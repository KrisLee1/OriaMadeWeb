// Feed two static, local framebuffers to the original VNC viewer and tab watcher.
import coast from './coast.svg?inline'
import dunes from './dunes.svg?inline'
const tabs=[],sessions=new Map()
let active='',watcher
export const viewerOpen=()=>Boolean(active)
function notify(){watcher?.onmessage({active,tabs:tabs.map(t=>({...t}))})}
export function openDesktop(host) {
  active=host
  if(!tabs.some(t=>t.id===host))tabs.push({id:host,title:host==='lab'?'home-lab':'edge-node',endpoint:'127.0.0.1:'+(host==='lab'?15900:15901),sshUser:'demo',hostId:host})
  notify()
}
async function picture({host,width,height}){
  const img=new Image()
  img.src=host==='lab'?dunes:coast
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  const scale=Math.max(width/img.naturalWidth,height/img.naturalHeight)
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale
  ctx.drawImage(img,(width-w)/2,(height-h)/2,w,h)
  const data=ctx.getImageData(0,0,width,height).data
  const frame=new Uint8Array(data.length+10),view=new DataView(frame.buffer)
  frame[0]=10;frame[1]=2;view.setUint16(6,width);view.setUint16(8,height);frame.set(data,10)
  return frame.buffer
}
export async function vncCommand(command,args,desktop) {
  switch(command){
    case 'vnc_window_action':
      if(['close','minimize'].includes(args.action)){
        if(args.action==='close')tabs.length=0
        active='';window.dispatchEvent(new Event('website-close-viewer'))
      }
      return false
    case 'vnc_watch_tabs':watcher=args.updates;notify();return
    case 'vnc_workspace_watch':args.updates.onmessage({type:'hosts',data:desktop});return
    case 'vnc_select_tab':if(tabs.some(t=>t.id===args.tabId))active=args.tabId;notify();return
    case 'vnc_close_tab':{
      const index=tabs.findIndex(t=>t.id===args.tabId)
      if(index<0)return
      tabs.splice(index,1)
      if(active===args.tabId)active=tabs[Math.min(index,tabs.length-1)]?.id??''
      notify()
      if(!active)window.dispatchEvent(new Event('website-close-viewer'))
      return
    }
    case 'vnc_begin':{
      const id=crypto.randomUUID()
      sessions.set(id,{host:args.tabId,stage:0,width:Math.min(1920,window.innerWidth),height:Math.min(1440,window.innerHeight)})
      return {id,sshUser:'demo'}
    }
    case 'vnc_next':{
      const session=sessions.get(args.id)
      if(!session)throw Error('disconnected')
      if(session.stage++===0){const first=new Uint8Array(9),v=new DataView(first.buffer);first[0]=1;v.setUint16(5,session.width);v.setUint16(7,session.height);return first.buffer}
      if(session.stage===2)return picture(session)
      return new Promise(resolve=>{session.finish=resolve})
    }
    case 'vnc_end':sessions.get(args.id)?.finish?.(null);sessions.delete(args.id);return
    case 'vnc_input':case 'vnc_forget_password':return
    default:throw Error(document.getElementById('root').dataset.notice)
  }
}
