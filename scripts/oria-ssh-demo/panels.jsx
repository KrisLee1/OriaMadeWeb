// These actions open the website's existing interactive terminal and file demos.
import {useEffect,useRef} from 'react'
import {FileWorkspaceProvider as NativeFiles, OpenFilesButton as NativeFilesButton, useFileWorkspace as useNativeFiles} from 'website-native-files'
import {TerminalWorkspaceProvider as NativeTerminal, OpenTerminalButton as NativeTerminalButton, useTerminalWorkspace as useNativeTerminal} from 'website-native-terminal'
import {terminalStory} from './agent-terminal'
import {fileStory} from './agent-files'
import { useTranslation } from 'react-i18next'
import { FolderSync, SquareTerminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
function open(section) { parent.postMessage({type:'oria-ssh-section',section}, '*') }
function WatchFileScene() {
  const {open}=useNativeFiles()
  const current=useRef(open)
  current.current=open
  useEffect(()=>{
    const show=event=>current.current(event.detail)
    window.addEventListener('website-show-files',show)
    return ()=>window.removeEventListener('website-show-files',show)
  },[])
  return null
}
export function FileWorkspaceProvider({children,...props}) {
  return fileStory?<NativeFiles {...props}><WatchFileScene/>{children}</NativeFiles>:children
}
export const TerminalWorkspaceProvider = ({children,...props}) => terminalStory?<NativeTerminal {...props}>{children}</NativeTerminal>:children
const terminal = {
  openHost:()=>open('terminal'),busy:false, serviceBusy:()=>false, foregroundSession:()=>null, commandTerminating:()=>false,
  openPreset:()=>open('terminal'), showCommand:()=>open('terminal'), revealCommand:()=>open('terminal'),
}
export const useTerminalWorkspace = () => {const native=useNativeTerminal();return terminalStory?native:terminal}
const files = {open:()=>open('files'),count:0}
export const useFileWorkspace = () => {const native=useNativeFiles();return fileStory?native:files}
function Entry({section, label, icon: Icon, disabled, onOpen, className=''}) {
  return <Button type="button" variant="ghost" size="icon-sm" className={'nodrag nopan '+className}
    title={label} aria-label={label} disabled={disabled} onClick={()=>{onOpen?.();open(section)}}><Icon/></Button>
}
export function OpenFilesButton(props) {
  const {t}=useTranslation('files')
  if(fileStory)return <NativeFilesButton {...props}/>
  return <Entry {...props} section="files" label={t('title')} icon={FolderSync}/>
}
export function OpenTerminalButton({workspace,...props}) {
  const {t}=useTranslation('terminal')
  if(terminalStory)return <NativeTerminalButton {...props} workspace={workspace}/>
  return <Entry {...props} section="terminal" label={t(workspace?'workspace':'open')} icon={SquareTerminal}/>
}
