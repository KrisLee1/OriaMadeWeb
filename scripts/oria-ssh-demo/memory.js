// Only fixture operations exist here. There is no native transport, network or persistent data.
import {terminalStory,terminalCommand,terminalStep} from './agent-terminal'
import {fillServiceTemplate,builtinServiceTemplates} from '@/features/commands/service-template-catalog'
import {fileCommand,fileStep,fileStory} from './agent-files'
import {viewerOpen,vncCommand} from './vnc-fixture'
import {agentCommand,agentStep} from './agent-fixture'
import {emptyHost, emptyRule} from '@/features/tunnels/rule-model'
import {primaryLogin, resolvedLogin} from '@/features/hosts/login-identities'
import {directServiceTemplate} from '@/features/commands/direct-service-templates'
import {newAction,newService} from '@/features/commands/command-model'

export const isTauri = () => true
export const getCurrentWindow = () => ({label:viewerOpen()?'vnc-demo':'main'})
export const getCurrentWebview = () => ({onDragDropEvent:async()=>()=>{}})
export class Channel {}
const events = new EventTarget()
export async function listen(name, listener) {
  const handle = event => listener({payload:event.detail})
  events.addEventListener(name,handle)
  return () => events.removeEventListener(name,handle)
}
export async function emit(name, payload) {
  events.dispatchEvent(new CustomEvent(name, {detail:structuredClone(payload)}))
}

function host(id,name,address,icon,color) {
  return {...emptyHost(),id,name,address,user:'demo',appearance:{icon:{kind:'builtin',value:icon},color}}
}
function service(id,name,port,color,protocol,icon,ruleIds) {
  return {...newService('lab'),id,name,port,color,revision:'1',directProtocol:protocol,icon:{kind:'builtin',value:icon},ruleIds}
}
function rule(id,name,kind,bindPort,targetPort,color,protocol,hostId='lab') {
  return {...emptyRule(hostId),id,name,kind,bindPort,targetPort,color,serviceProtocol:protocol}
}
const state = {
  revision:1, hosts:[host('lab','home-lab','lab.example.com','server','#5b9fe6'),host('edge','edge-node','edge.example.com','cloud','#67ad98')],
  addedHostIds:['lab','edge'], services:[
    service('desktop','TigerVNC',5900,'#a58adf','vnc','monitor',['vnc']),
    service('web','JupyterLab',8888,'#e8b45f','http','notebook',['web']),
  ],
  rules:[rule('vnc','TigerVNC','L',15900,5900,'#a58adf','vnc'),
    rule('web','Notebook','L',18888,8888,'#e8b45f','http'),
    rule('proxy','SOCKS5','D',1080,0,'#67ad98',null,'edge'),rule('webhook','Webhook','R',18080,8080,'#58b9c8','http','edge')],
  runtimes:[],loginCredentials:[], diagnostics:[],activity:[],sourceFiles:[],
  closeToTray:false,autoSyncHosts:false,agentSupported:false,autostart:false,autostartSupported:false,
  hostUndoCount:0,forwardUndoCount:0,passwordStorageSupported:false,
}
const initialStory=new URLSearchParams(location.search).get('story')
const webhook=state.rules.find(r=>r.id==='webhook')
if(initialStory==='ports')state.rules=state.rules.filter(r=>r!==webhook)
const statusAction={...newAction('status','status'),id:'status',command:'jupyter server list'}
state.services[1].executionEnabled=true
state.services[1].actions=[{...newAction('start','start'),id:'start',command:initialStory==='deploy'?'jupyter lab --notebook-dir=/srv/demo/notebooks':'jupyter lab'},statusAction]
if(initialStory==='templates')state.services=state.services.filter(s=>s.id!=='web')
const analyst = {id:'lab-analyst',label:'',user:'analyst',authMethod:'auto',identityFiles:[]}
state.hosts[0].logins = [analyst]
state.hosts[0].credentialIds = [analyst.id]
state.loginCredentials = [analyst]
function snapshot() { return structuredClone(state) }
function publish() {
  const web = state.runtimes.find(item=>item.ruleId==="web")
  parent.postMessage({type:"oria-ssh-signal",signal:web?.status!=="listening"?"stopped":web.sentPerSecond?"traffic":"listening"},"*")
  state.revision++
  void emit('tunnel://snapshot',state)
  return snapshot()
}
function run(id,mode,loginId) {
  const rule = state.rules.find(item=>item.id===id)
  if (!rule) return
  const traffic = mode==='traffic', listening = mode!=='stopped'
  const host = state.hosts.find(item=>item.id===rule.hostId)
  const previous = state.runtimes.find(item=>item.ruleId===id)
  const identity = previous?.status==='listening' ? previous.loginIdentityId :
    loginId ?? rule.loginIdentityId ?? host.defaultLoginId ?? primaryLogin(host)
  const runtime = {
    loginIdentityId:identity,
    ruleId:id,runId:'demo-'+id,status:listening?'listening':'stopped',message:'',desiredRunning:listening,
    boundAddress:rule.bindAddress,boundPort:rule.bindPort||49152,connections:traffic?1:0,
    sent:traffic?32768:0,received:traffic?65536:0,sentPerSecond:traffic?2048:0,receivedPerSecond:traffic?4096:0,
    retryCount:0,uptimeSecs:0,configurationChanged:false,targetHealth:{},history:[],
  }
  state.runtimes = [...state.runtimes.filter(item=>item.ruleId!==id),runtime]
  if (previous?.status!==runtime.status) record(rule,runtime.status,0,false,identity)
}
function record(rule,event,age=0,warning=false,identity='primary:'+rule.hostId) {
  const host = state.hosts.find(item=>item.id===rule.hostId)
  state.activity.push({
    timestamp:Date.now()-age,hostId:rule.hostId,ruleId:rule.id,runId:'demo-'+rule.id,
    username:resolvedLogin(host,identity)?.user,loginIdentityId:identity,event,level:warning?'warning':'info',retryCount:warning?1:0,
    serviceIds:state.services.filter(svc=>svc.ruleIds.includes(rule.id)).map(svc=>svc.id),
  })
  if (state.activity.length>1000) state.activity.shift()
}
const desktop=state.rules[0], notebook=state.rules[1]
record(desktop,'connecting',138000)
record(desktop,'reconnecting',124000,true)
record(notebook,'listening',110000)
record(notebook,'stopped',67000)
record(desktop,'authenticating',28000)

run('vnc','traffic')
run('proxy','listening')
export function demoSignal(mode) {
  if (!state.rules.some(rule=>rule.id==='web')) return
  run('web',mode)
  publish()
}
let panelShown=false
let observations=[]
export function applyAgentStep(story, step) {
  const effect=step?.effect
  if(story==='vnc' && !state.rules.some(r=>r.id==='edge-vnc')){
    state.rules.push(rule('edge-vnc','TigerVNC','L',15901,5900,'#a58adf','vnc','edge'))
    state.services.push({...service('edge-desktop','TigerVNC',5900,'#a58adf','vnc','monitor',['edge-vnc']),hostIds:['edge']})
    run('edge-vnc','listening');publish()
  }
  if(terminalStory){
    terminalStep(effect,emit)
    if(!panelShown){panelShown=true;void emit('tunnel://open-terminal',null)}
  }
  if(effect==='serviceStatus'||effect==='serviceStart'){
    const time=Date.now(),fact={value:'running',checkedAt:time,validUntil:time+60000,sourceRunId:'cmd-demo',expired:false}
    observations=[{serviceId:'web',serviceRevision:'1',hostId:'lab',loginId:'primary:lab',hostIdentity:'demo@lab.example.com:22',revision:state.revision,status:fact,health:{...fact,value:'unknown'}}]
    void emit('service://observations',observations)
  }
  if(fileStory){
    fileStep(effect,emit)
    const show=story==='delete'?effect==='deleted':story==='deploy'?(!effect||effect==='upload'):true
    if(show && !panelShown){
      panelShown=true
      window.dispatchEvent(new CustomEvent('website-show-files',{detail:story==='relay'?'edge':'lab'}))
    }
  }
  if(effect==='listen'||effect==='open') demoSignal(effect==='listen'?'listening':'traffic')
  if(effect==='createReverse' && !state.rules.some(r=>r.id==='webhook')){state.rules.push(webhook);publish()}
  if(effect==='reverse'||effect==='stopReverse'){run('webhook',effect==='reverse'?'listening':'stopped');publish()}
  if(effect==='addHost'&&!state.hosts.some(h=>h.id==='staging')){
    state.hosts.push(host('staging','staging','stage.example.com','cloud','#bd7847'))
    state.addedHostIds.push('staging')
    publish()
  }
  if(effect==='template'){
    const preset=builtinServiceTemplates.find(t=>t.id==='jupyter')
    if(preset && !state.services.some(s=>s.id==='web')){
      const draft=service('web','JupyterLab',8888,'#e8b45f','http','notebook',[])
      state.services.push({...fillServiceTemplate(draft,directServiceTemplate(preset)),executionEnabled:true})
    }
    publish()
  }
  if(effect==='stopProxy'){run('proxy','stopped');publish()}
  if(effect==='login'||effect==='style') {
    const host=state.hosts.find(item=>item.id===(effect==='login'?'lab':'edge'))
    if(host){
      if(effect==='login')host.defaultLoginId='lab-analyst'
      else {host.name='staging';host.appearance={...host.appearance,color:'#bd7847'}}
      publish()
    }
  }
  agentStep(story,step,emit)
  window.dispatchEvent(new CustomEvent('website-agent-view',{detail:{effect,story}}))
}
function save(collection, item) {
  const next = {...item,id:item.id||crypto.randomUUID()}
  state[collection] = [...state[collection].filter(old=>old.id!==next.id),next]
  return next
}
const update = {currentVersion:'2.0.0',revision:1,phase:'idle',unavailable:'development',release:null,canInstall:false,canDownload:false,autoCheck:false}
export async function invoke(command,args={}) {
  if(command==='service_observations')return structuredClone(observations)
  if(terminalStory && (command.includes('terminal') || command==='set_active_terminal_panes'))return terminalCommand(command,args,emit)
  if(command.startsWith('vnc_'))return vncCommand(command,args,snapshot())
  if(fileStory && command.startsWith('file_') && !args.request?.browseOnly && !args.session?.startsWith?.('folder-picker:'))return fileCommand(command,args,emit)
  if (command.startsWith('agent_') || command.startsWith('file_')) {
    return agentCommand(command, args, emit)
  }
  switch(command) {
    case 'snapshot': case 'refresh_hosts': return snapshot()
    case 'command_runs': case 'terminal_sessions': case 'update_install_context': case 'saved_commands': return []
    case 'update_snapshot': case 'check_update': return update
    case 'password_status': return args.ids.map(id=>({id,supported:false,saved:false,error:null}))
    case 'login_credential_password_status': return {supported:false,saved:false,error:null}
    case 'save_host': {
      const host = save('hosts',args.host)
      if (!state.addedHostIds.includes(host.id)) state.addedHostIds.push(host.id)
      return publish()
    }
    case 'save_service_profile': save('services',{...args.service,revision:String(state.revision+1)}); return publish()
    case 'delete_service_profile': state.services=state.services.filter(item=>item.id!==args.id); return publish()
    case 'save_rule': {
      const item=save('rules',args.rule)
      for (const link of args.serviceLinks??[]) {
        const svc=state.services.find(s=>s.id===link.id)
        if (svc) svc.ruleIds=[...svc.ruleIds.filter(id=>id!==item.id),...(link.selected?[item.id]:[])]
      }
      return publish()
    }
    case 'delete_rules': case 'delete_rule': {
      const ids=args.ids??[args.id]
      state.rules=state.rules.filter(item=>!ids.includes(item.id))
      state.runtimes=state.runtimes.filter(item=>!ids.includes(item.ruleId))
      state.services.forEach(svc=>{svc.ruleIds=svc.ruleIds.filter(id=>!ids.includes(id))})
      return publish()
    }
    case 'start_rule': case 'stop_rule': run(args.id,command==='start_rule'?'listening':'stopped',args.loginId); publish(); return
    case 'start_batch': case 'stop_batch':
      args.ids.forEach(id=>run(id,command==='start_batch'?'listening':'stopped')); publish()
      return args.ids.map(id=>({id,accepted:true}))
    case 'preview_service_commands': return {}
    case 'open_service': case 'open_host_service':
      if (args.id==='vnc'||args.serviceId==='desktop') parent.postMessage({type:'oria-ssh-section',section:'vnc'},'*')
      return
    case 'is_default_vnc': return false
    case 'set_native_language': case 'set_language': case 'set_window_appearance': return
    default: throw new Error(document.getElementById('root').dataset.notice || 'Website demo')
  }
}
