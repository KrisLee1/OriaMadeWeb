'use client'

// Historical v0.1.1 proxy card used by the release notes.
import {useState, type CSSProperties} from 'react'
import {ArrowRight, CopyPlus, ExternalLink, Globe, Info, Play, ScreenShare, Settings2, ShieldOff, Square, SquareTerminal, Trash2, X} from 'lucide-react'
import type {Locale} from '@/i18n/config'
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import type {DemoCopy} from './demo-copy'
import {NativeConnectionIcon} from './native-icons'
import {proxyBrowserChoices as proxyBrowsers} from './proxy-browser-options'
import {isDemoForwardActive, type DemoStatus} from './simulation'
import {tunnelUpdateCopy} from './updates-copy'
import {vncUpdateCopy} from './vnc-update-copy'

const rules=[
 {name:'VNC',kind:'L',protocol:'vnc',from:'127.0.0.1:5900',to:'127.0.0.1:5900',color:'#4399ff',icon:'monitor'},
 {name:'PostgreSQL',kind:'L',from:'127.0.0.1:15432',to:'127.0.0.1:5432',color:'#9b72ff',icon:'database'},
 {name:'Webhook',kind:'R',from:'127.0.0.1:19000',to:'127.0.0.1:9000',color:'#ef63a4',icon:'braces'},
 {name:'Preview share',kind:'R',from:'127.0.0.1:18080',to:'127.0.0.1:5173',color:'#ed923e',icon:'globe'},
 {name:'Grafana',kind:'L',from:'127.0.0.1:13001',to:'127.0.0.1:3000',color:'#2cb6c5',icon:'globe'},
 {name:'SOCKS5',kind:'D',from:'127.0.0.1:1080',to:'SOCKS5 · SSH 22',color:'#4ab976',icon:'network'},
]
const recipes=[
 {name:'Nginx',color:'#4ab976',command:'nginx',icon:'nginx',count:5,port:3000,hosts:[0,2]},
 {name:'JupyterLab',color:'#ed923e',command:'jupyter',icon:'jupyter',count:4,port:8888,hosts:[2]},
 {name:'PostgreSQL',color:'#4399ff',command:'postgresql',icon:'postgresql',count:5,port:5432,hosts:[0,2]},
 {name:'Tomcat',color:'#9b72ff',command:'tomcat',icon:'apachetomcat',count:5,port:9000,hosts:[1]},
 {name:'Gitea',color:'#2cb6c5',command:'gitea',icon:'gitea',count:5,port:3001,hosts:[]},
]
const ruleServices:Record<number,number[]>={1:[2],2:[3],5:[1,0]}
function ProxyBrowserPreview({locale,copy,status,name,service}:{locale:Locale;copy:DemoCopy;status:DemoStatus;name:string;service?:typeof recipes[number]}) {
 const update=tunnelUpdateCopy[locale],[selection,setSelection]=useState('')
 return <span className="demo-proxy-preview">
  <DropdownMenu><DropdownMenuTrigger className="demo-proxy-trigger" disabled={status!=='listening'} aria-label={`${update.openProxyBrowser} · ${name}`} title={update.openProxyBrowser}>
   {service?<NativeConnectionIcon name={service.icon} color="var(--oria-color-muted-fg)"/>:<Globe size={15}/>}
  </DropdownMenuTrigger><DropdownMenuContent align="end" className="demo-proxy-menu">
   {proxyBrowsers.map(browser=><DropdownMenuItem key={browser.name} onClick={()=>setSelection(browser.name)}><img src={`/products/oria-tunnel/browsers/${browser.icon}.svg`} width={16} height={16} alt=""/>{browser.name}</DropdownMenuItem>)}
  </DropdownMenuContent></DropdownMenu>
  {selection&&<span className="demo-proxy-notice" role="status"><strong>{selection}</strong>{service&&<code>127.0.0.1:{service.port}</code>}<span>{update.demoNotice}</span><button type="button" onClick={()=>setSelection('')} aria-label={copy.stop}><X size={12}/></button></span>}
 </span>
}
const style=(color:string)=>({'--route-color':color}) as CSSProperties
function ToolIcons({host=false,service=false,copy}:{host?:boolean;service?:boolean;copy?:DemoCopy}){return <span className="demo-row-tools" aria-hidden="true"><Info/><Settings2/><CopyPlus/>{host&&<SquareTerminal/>}<Trash2 className="demo-danger"/>{service&&<ShieldOff/>}{host&&<span className="demo-host-test"><Play/>{copy?.testConnection}</span>}</span>}
function Stopped({copy,status='stopped'}:{copy:DemoCopy;status?:DemoStatus}){const tone=status==='listening'?'success':['connecting','authenticating','verifying-host','reconnecting','authenticationError','hostKeyError'].includes(status)?'warning':status==='stopped'?'neutral':'danger';return <span className="demo-status" data-tone={tone}><i/>{copy[status]}</span>}
function ForwardAction({copy,status,name,onToggle}:{copy:DemoCopy;status:DemoStatus;name:string;onToggle:()=>void}) {
 const running=isDemoForwardActive(status),label=running?copy.stop:copy.start
 return <button type="button" className="demo-start" data-running={running} aria-label={`${label} ${name}`} onClick={onToggle}>{running?<Square/>:<Play/>}{label}</button>
}
function VncServiceLink({locale,status}:{locale:Locale;status:DemoStatus}){
 const label=vncUpdateCopy[locale].demo.openVnc
 return status==='listening'
  ? <a className="demo-proxy-trigger" href="#vnc" aria-label={label} title={label}><ScreenShare size={16}/></a>
  : <button className="demo-proxy-trigger" type="button" disabled aria-label={label} title={label}><ScreenShare size={16}/></button>
}
export function RuleContent({index,copy,status,locale,onToggle}:{index:number;copy:DemoCopy;status:DemoStatus;locale:Locale;onToggle:(index:number)=>void}){
 const rule=rules[index]
 return <div className="demo-map-rule" style={style(rule.color)}>
  <div className="demo-rule-title"><NativeConnectionIcon name={rule.icon} color={rule.color}/><strong>{rule.name}</strong><Stopped copy={copy} status={status}/></div>
  <div className="demo-rule-kind"><span>{copy[`type${rule.kind}` as 'typeL'|'typeR'|'typeD']}</span><span>↑ 0 B&nbsp; ↓ 0 B</span></div>
  <div className="demo-route"><code>{rule.from}</code><ArrowRight/><code>{rule.to}</code><span className="demo-port-actions">{rule.kind==='D'?<ProxyBrowserPreview locale={locale} copy={copy} status={status} name={rule.name}/>:rule.protocol==='vnc'?<VncServiceLink locale={locale} status={status}/>:index!==1&&<ExternalLink aria-hidden="true"/>}</span></div>
  {rule.kind==='D'&&<div className="demo-proxy-services">{ruleServices[index].map(id=><ProxyBrowserPreview key={id} locale={locale} copy={copy} status={status} name={recipes[id].name} service={recipes[id]}/>)}</div>}
  <div className="demo-rule-actions"><ToolIcons/><ForwardAction copy={copy} status={status} name={rule.name} onToggle={()=>onToggle(index)}/></div>
 </div>
}
