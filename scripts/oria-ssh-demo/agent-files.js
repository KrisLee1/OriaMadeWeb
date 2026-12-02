// Isolated directory entries and queue snapshots for OriaSSH's actual FileWorkspaceProvider.
import {syncTransferActivity} from './agent-fixture'
const story = new URLSearchParams(location.search).get('story')
export const fileStory = ['files','folders','delete','transfer','deploy','relay'].includes(story)
const home = '/Users/demo'
const remote = '/srv/demo'
const names = {lab:'home-lab',edge:'edge-node'}
const contents = new Map()
const directories = new Set()
const versions = new Map()
const key = (host,path) => JSON.stringify([host,path])
function createDirectory(host,path) {
  if (!path || directories.has(key(host,path))) return
  directories.add(key(host,path))
  createDirectory(host,path.slice(0,path.lastIndexOf('/')))
}
for (const host of ['local','lab','edge']) {
  const base = host==='local' ? home : remote
  for (const dir of [base+'/src',base+'/assets',...(host==='local'?[base+'/export',base+'/build']:['/srv/releases','/srv/previews'])]) createDirectory(host,dir)
  contents.set(key(host,base+'/README.md'),'# Demo\n')
  contents.set(key(host,base+'/config.json'),'{\n  "port": 3000\n}\n')
}
const notebook = JSON.stringify({cells:[],metadata:{},nbformat:4,nbformat_minor:5})
if(story==='deploy'){
  createDirectory('local',home+'/notebooks')
  contents.set(key('local',home+'/notebooks/analysis.ipynb'),notebook)
}
if(story==='relay')createDirectory('lab','/srv/releases/build')
const state = {revision:1,sessions:[],tasks:[],warning:null}
const now = Date.now()
window.addEventListener('website-file-deleted',event=>{
  for(const path of event.detail)contents.delete(key('lab',path))
  window.dispatchEvent(new Event('website-directory-changed'))
})
function snapshot(){return structuredClone(state)}
function notify(emit) {
  state.revision++
  syncTransferActivity(state.tasks,emit)
  return emit('files://snapshot',snapshot())
}
function listing(host,requested) {
  const path=requested || (host==='local'?home:remote)
  const prefix=path==='/'?'/':path+'/'
  const entries=[]
  for (const id of [...directories,...contents.keys()]) {
    const [owner,child]=JSON.parse(id)
    if (owner!==host || !child.startsWith(prefix))continue
    const name=child.slice(prefix.length)
    if(!name || name.includes('/'))continue
    entries.push({id,name,kind:directories.has(id)?'directory':'file',size:contents.get(id)?.length??0,modified:now,permissions:null})
  }
  return {id:key(host,path),path,parent:path.slice(0,path.lastIndexOf('/'))||'/',entries}
}
function route(host) {return {hostId:host,hostName:names[host],sessionId:'files-'+host,routeKey:host,route:[host]}}
function transfer(direction,source,target) {
  const relay=direction==='relay',download=direction==='download'
  const id=relay?'relay-demo':download?'download-demo':'upload-demo'
  const total=download?new TextEncoder().encode(contents.get(key('lab',source))).length:story==='deploy'?notebook.length:14680064
  return {...route(relay?'edge':'lab'),id,agentName:'Codex',direction,transport:relay?'checking':null,
    sourceRemote:relay||download?route('lab'):null,targetRemote:download?null:route(relay?'edge':'lab'),
    sources:[source],sourceKinds:[download?'file':'directory'],target,destination:target+'/'+source.split('/').at(-1),
    phase:'transferring',bytes:Math.round(total*.36),total,count:1,completed:[],skipped:0,revision:1,
    speed:49152,eta:null,started:Date.now(),finished:null,error:null,temp:null,conflict:null}
}
export function fileStep(effect,emit) {
  if(effect==='writeFile'){
    const id=key('lab',remote+'/config.json')
    contents.set(id,'{\n  "port": 8888\n}\n')
    versions.set(id,'rev-updated')
  }
  if(effect==='mkdir')createDirectory('lab',remote+'/build')
  if(effect==='rename'){directories.delete(key('lab',remote+'/build'));createDirectory('lab',remote+'/release')}

  let job
  if(effect==='upload')job=story==='deploy'?transfer('upload',home+'/notebooks',remote):transfer('upload',home+'/build','/srv/releases')
  if(effect==='download')job=transfer('download',remote+'/README.md',home+'/export')
  if(effect==='relay')job=transfer('relay','/srv/releases/build','/srv/previews')
  if(job)state.tasks=[job,...state.tasks.filter(t=>t.id!==job.id)]
  const task=state.tasks.find(t=>t.id===(effect==='relayProgress'?'relay-demo':'upload-demo'))
  if(task && ['pauseTransfer','resumeTransfer','uploaded','relayProgress'].includes(effect)) {
    task.phase=effect==='uploaded'?'completed':effect==='pauseTransfer'?'paused':'transferring'
    task.bytes=Math.round(task.total*(effect==='uploaded'?1:effect==='pauseTransfer'?.36:.72))
    task.revision++
    if(effect==='relayProgress')task.transport='direct'
    if(effect==='uploaded'){task.finished=Date.now();task.completed=[...task.sources];createDirectory('lab',task.destination);contents.set(key('lab',task.destination+'/analysis.ipynb'),notebook)}
  }
  void notify(emit)
  if(['mkdir','rename','writeFile','deleted','uploaded'].includes(effect))window.dispatchEvent(new Event('website-directory-changed'))
}
export async function fileCommand(command,args,emit) {
  const host=state.sessions.find(s=>s.id===args.session)?.hostId??'local'
  switch(command) {
    case 'file_snapshot':return snapshot()
    case 'file_connect': {
      const id=args.request.hostId, sid='files-'+id
      if(!state.sessions.some(s=>s.id===sid))state.sessions.push({...route(id),id:sid,loginId:'primary:'+id,user:'demo',endpoint:id+'.example.com:22',phase:'connected',fingerprint:null,error:null})
      await notify(emit);return sid
    }
    case 'file_disconnect':state.sessions=state.sessions.filter(s=>s.id!==args.id);await notify(emit);return
    case 'file_list':return listing(host,args.path)
    case 'file_read_text':case 'file_preview':{
      const value=contents.get(args.id)
      if(value===undefined)throw Error('notFound')
      return command==='file_preview'?new TextEncoder().encode(value).buffer:{text:value,size:value.length,version:versions.get(args.id)??'rev-demo',encoding:'utf-8',modified:now,lineEnding:'lf'}
    }
    case 'file_write_text':
      if(!contents.has(args.id)||args.expected!==(versions.get(args.id)??'rev-demo'))throw Error('version_conflict')
      contents.set(args.id,args.text);versions.set(args.id,crypto.randomUUID());await notify(emit);return fileCommand('file_read_text',args,emit)
    case 'file_control':{
      const t=state.tasks.find(item=>item.id===args.id)
      if(!t) return
      if(args.action==='clear')state.tasks=state.tasks.filter(item=>item!==t)
      else if(['pause','resume','cancel'].includes(args.action)){t.phase={pause:'paused',resume:'transferring',cancel:'cancelled'}[args.action];t.revision++}
      await notify(emit);return
    }
    case 'file_clear_history':state.tasks=state.tasks.filter(t=>!['completed','cancelled'].includes(t.phase));await notify(emit);return
    default:throw Error(document.getElementById('root').dataset.notice)
  }
}
