// Host icons and endpoint labels follow OriaSSH's HostIcon and FileEndpointLabel.
import {Cloud, Monitor, Server, SquareTerminal} from 'lucide-react'
const hosts = {
  'dev-workspace': {icon:SquareTerminal, color:'#58b9c8', user:'developer'},
  'home-lab': {icon:Server, color:'#5b9fe6', user:'demo'},
  'cloud-services': {icon:Cloud, color:'#67ad98', user:'ubuntu'},
}
function sample(name:string) { return hosts[name as keyof typeof hosts] }
export function SampleHostIcon({name}:{name:string}) {
  const host=sample(name), Icon=host?.icon??Monitor
  return <Icon size={16} aria-hidden="true" style={{color:host?.color}}/>
}
export function FileEndpointLabel({name,local}:{name:string;local:string}) {
  const host=sample(name)
  return <span className="file-endpoint-label"><SampleHostIcon name={name}/>
    <span>{host?name:local}</span>{host&&<small>· {host.user}</small>}
  </span>
}
