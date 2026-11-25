// These actions open the website's existing interactive terminal and file demos.
import { useTranslation } from 'react-i18next'
import { FolderSync, SquareTerminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
function open(section) { parent.postMessage({type:'oria-ssh-section',section}, '*') }
export const FileWorkspaceProvider = ({children}) => children
export const TerminalWorkspaceProvider = FileWorkspaceProvider
const terminal = {
  busy:false, serviceBusy:()=>false, foregroundSession:()=>null, commandTerminating:()=>false,
  openPreset:()=>open('terminal'), showCommand:()=>open('terminal'), revealCommand:()=>open('terminal'),
}
export const useTerminalWorkspace = () => terminal
const files = {open:()=>open('files'),count:0}
export const useFileWorkspace = () => files
function Entry({section, label, icon: Icon, disabled, onOpen, className=''}) {
  return <Button type="button" variant="ghost" size="icon-sm" className={'nodrag nopan '+className}
    title={label} aria-label={label} disabled={disabled} onClick={()=>{onOpen?.();open(section)}}><Icon/></Button>
}
export function OpenFilesButton(props) {
  const {t}=useTranslation('files')
  return <Entry {...props} section="files" label={t('title')} icon={FolderSync}/>
}
export function OpenTerminalButton({workspace,...props}) {
  const {t}=useTranslation('terminal')
  return <Entry {...props} section="terminal" label={t(workspace?'workspace':'open')} icon={SquareTerminal}/>
}
