// Sample PTY bytes for the v2 TerminalWorkspace. All input is interpreted in memory.
import {terminalClientId} from '@/features/terminal/client-id'
const story=new URLSearchParams(location.search).get('story')
export const terminalStory=['shared','directory','multiline'].includes(story)
const home='/home/demo'
let cwd=home+'/workspace',sequence=0,channel,typed=''
const session={id:'ssh',requestId:'ssh',clientId:terminalClientId(),hostId:'lab',hostName:'home-lab',loginId:'primary:lab',
  endpoint:'demo@lab.example.com:22',routeHostIds:['lab'],serviceId:null,actionId:null,label:'home-lab',phase:'running',
  revision:1,startedAt:Date.now(),finishedAt:null,exitCode:null,exitSignal:null,error:null,fingerprint:null,submitted:true,cols:80,rows:24}
function prompt(){return '\x1b]6973;ssh;nativePrompt;0;'+btoa([cwd,home,'1','','','','','bash','linux-gnu'].join('\0'))+'\x07\x1b[3J\x1b[2J\x1b[H$ '}
const records=[]
let history=prompt()
function capture(line){
  const output=[]
  for(const command of line.trim().split('\n')){
    if(command==='cd logs' && cwd===home+'/workspace')cwd+='/logs'
    else if(command==='pwd')output.push(cwd)
    else if(command==='ls')output.push(cwd.endsWith('/logs')?'app.log  service.log':'assets  config.json  logs  README.md  src')
    else if(command==='cd log')output.push('cd: no such file or directory: log')
    else if(command)output.push(document.getElementById('root').dataset.notice || 'Demo')
  }
  return line.replaceAll('\n','\r\n')+'\r\n'+(output.length?output.join('\r\n')+'\r\n':'')+prompt()
}
if(story==='shared')history+=capture('cd log')
function send(text){channel?.onmessage({id:'ssh',sequence:++sequence,powerShellEditor:false,bytes:Array.from(new TextEncoder().encode(text))})}
function execute(line){const text=capture(line);history+=text;send(text);delete session.agentDraft}
function publish(emit){session.revision++;return emit('terminal://sessions',[session])}
export function terminalStep(effect,emit){
  if(effect==='attached')session.agentName='Codex'
  if(effect==='draft'||effect==='multiDraft')session.agentDraft={id:effect,command:effect==='draft'?'cd logs':'pwd\nls'}
  if((effect==='cd'||effect==='multiRun') && session.agentDraft)execute(session.agentDraft.command)
  void publish(emit)
}
export async function terminalCommand(command,args,emit) {
  switch(command){
    case 'record_terminal_command':records.push({command:args.command,cwd:args.cwd,output:args.output});return
    case 'clear_terminal_commands':records.length=0;return
    case 'terminal_sessions':return [structuredClone(session)]
    case 'attach_terminal':channel=args.onEvent;send(history);return
    case 'detach_terminal':channel=undefined;return
    case 'resize_terminal':case 'ack_terminal':case 'set_active_terminal_panes':return
    case 'take_over_agent_terminal':delete session.agentName;delete session.agentDraft;return publish(emit)
    case 'delegate_terminal':session.agentName='Codex';return publish(emit)
    case 'agent_terminal_draft':
      if(args.draft!==session.agentDraft?.id)return
      if(args.command)execute(args.command)
      else delete session.agentDraft
      return publish(emit)
    case 'terminal_input':{
      const bytes=new TextDecoder().decode(Uint8Array.from(args.bytes))
      for(const ch of bytes){
        if(ch==='\r'||ch==='\n'){const line=typed;typed='';execute(line)}
        else if(ch==='\x7f')typed=typed.slice(0,-1)
        else if(ch>=' ')typed+=ch
      }
      return
    }
    case 'close_terminal':session.finishedAt=Date.now();session.phase='closed';return publish(emit)
    case 'forget_terminal':return emit('terminal://sessions',[])
    default:throw Error(document.getElementById('root').dataset.notice)
  }
}
