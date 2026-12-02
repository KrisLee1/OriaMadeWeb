'use client'

// Viewer chrome and display controls adapted from OriaTunnel v0.3.0 VncHeader,
// WindowHeader and WindowControl (GPL-3.0-only). The guest is page-local sample content.
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react'
import {ChevronsLeftRight, ChevronsRightLeft, Ellipsis, FileText, FolderSync, Gauge, ImageIcon, Keyboard, Minus, MousePointer2Off, Scan, Wallpaper, X, ZoomIn, ZoomOut} from 'lucide-react'
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs'
import labelsV2 from './locales/v2.json'
import {Button} from '@/components/ui/button'
import {DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import type {Locale} from '@/i18n/config'
import {PanelWalkthrough} from './panel-walkthrough'
import {getDemoCopy} from './demo-copy'
import {FileWorkspaceDemo} from './file-demo'
import {getFileDemoCopy} from './file-demo-copy'
import {SquareTerminal} from 'lucide-react'
import {TerminalDock} from './terminal-dock'
import type {vncUpdateCopy} from './vnc-update-copy'
import './vnc-desktop-demo.css'

const desktops = ['home-lab','edge-node'] as const
type Desktop = typeof desktops[number]
const initialNotes = {'home-lab':'coast.svg\n2560 × 1440\n\n~/Pictures/exports/','edge-node':'build.log\n\n~/workspace/logs/'}
const zoomLevels = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
type Panel = 'files' | 'terminal' | null

export const vncScenes = ['desktop', 'clipboard', 'files', 'terminal'] as const
type VncScene = typeof vncScenes[number]

export function VncDesktopDemo({locale, copy, scene}: {locale: Locale; scene: VncScene; copy: typeof vncUpdateCopy.en.demo}) {
  const labels = getDemoCopy(locale), files = getFileDemoCopy(locale)
  const figureRef = useRef<HTMLElement>(null)
  const windowRef = useRef<HTMLDivElement>(null)
  const [sideInset,setSideInset]=useState(180)
  const [chromeVisible,setChromeVisible] = useState(true)
  const viewport = useRef<HTMLDivElement>(null)
  const filesButton = useRef<HTMLButtonElement>(null), terminalButton = useRef<HTMLButtonElement>(null)
  const moreButton = useRef<HTMLButtonElement>(null), restoreButton = useRef<HTMLButtonElement>(null)
  const [windowState, setWindowState] = useState<'open' | 'closed' | 'minimized'>('open')
  const [size, setSize] = useState({width: 1056, height: 594})
  const [tabs,setTabs] = useState<Desktop[]>([...desktops])
  const [active,setActive] = useState<Desktop>('home-lab')
  const [zooms,setZooms] = useState<Record<Desktop,number|'fit'>>({'home-lab':'fit','edge-node':'fit'})
  const zoom = zooms[active]
  const setZoom = (value:number|'fit') => setZooms(previous=>({...previous,[active]:value}))
  const [expanded, setExpanded] = useState(false), [panel, setPanel] = useState<Panel>(null)
  const [filesMounted, setFilesMounted] = useState(false)
  const [mode, setMode] = useState('quality'), [hideCursor, setHideCursor] = useState(false)
  const [specialKeys, setSpecialKeys] = useState(false)
  const [notes,setNotes] = useState(initialNotes)
  const setNote = (value:string) => setNotes(previous=>({...previous,[active]:value}))
  function closeTab(id:Desktop) {
    const remaining=tabs.filter(tab=>tab!==id)
    if (!remaining.length) { dismiss('closed'); return }
    setTabs(remaining)
    const next=id===active?remaining[0]:active
    setActive(next)
    requestAnimationFrame(()=>figureRef.current?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')?.focus({preventScroll:true}))
  }
  const [localText, setLocalText] = useState('~/Pictures/exports/')
  const [previousScene, setPreviousScene] = useState(scene)
  if (previousScene !== scene) {
    setPreviousScene(scene)
    setWindowState('open')
    setPanel(scene === 'terminal' || scene === 'files' ? scene : null)
    if (scene === 'files') setFilesMounted(true)
  }
  const compact = size.width < 768
  const portrait = compact && size.height > size.width
  const fit = portrait ? size.width / 480 : Math.min(size.width / 1056, size.height / 594)
  const guestWidth = size.width / fit
  const guestHeight = size.height / fit
  const scale = zoom === 'fit' ? fit : zoom

  useLayoutEffect(()=>{
    const sides=windowRef.current?.querySelectorAll<HTMLElement>('.vnc-lights,.vnc-header-right')
    if(!sides?.length)return
    const measure=()=>setSideInset(Math.max(...Array.from(sides,side=>side.offsetWidth))+16)
    const observer=new ResizeObserver(measure)
    sides.forEach(side=>observer.observe(side))
    measure()
    return ()=>observer.disconnect()
  },[windowState,compact])
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const observer = new ResizeObserver(([{contentRect}]) => {
      if (!contentRect.width || !contentRect.height) return
      setSize({width: contentRect.width, height: contentRect.height})
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!specialKeys) return
    const timer = setTimeout(() => setSpecialKeys(false), 1400)
    return () => clearTimeout(timer)
  }, [specialKeys])
  useEffect(() => {
    if (!expanded) return
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="menu"], [role="dialog"]')) setExpanded(false) }
    const exit = () => { if (!document.fullscreenElement) setExpanded(false) }
    document.addEventListener('keydown', escape)
    document.addEventListener('fullscreenchange', exit)
    return () => { document.removeEventListener('keydown', escape); document.removeEventListener('fullscreenchange', exit); if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => {}) }
  }, [expanded])
  useEffect(()=>{
    const el=windowRef.current
    if(!el || windowState!=='open' || !matchMedia('(hover:hover) and (pointer:fine)').matches) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const hide=(delay=700)=>{
      if(timer===undefined)timer=setTimeout(()=>{setChromeVisible(false);timer=undefined},delay)
    }
    const track=(event:PointerEvent)=>{
      if(!event.buttons && (event.clientY-el.getBoundingClientRect().top<=8 || (event.target as Element).closest('.vnc-bar'))) {
        clearTimeout(timer)
        timer=undefined
        setChromeVisible(true)
      } else hide()
    }
    const leave=()=>hide()
    setChromeVisible(true)
    hide(1400)
    el.addEventListener('pointermove',track)
    el.addEventListener('pointerleave',leave)
    return ()=>{clearTimeout(timer);el.removeEventListener('pointermove',track);el.removeEventListener('pointerleave',leave)}
  },[active,scene,windowState])
  async function fullscreen() {
    if (expanded) {
      setExpanded(false)
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    } else {
      setExpanded(true)
      if (document.fullscreenEnabled) await document.documentElement.requestFullscreen().catch(() => {})
    }
  }
  function openPanel(next: Exclude<Panel, null>) {
    if (next === 'files') setFilesMounted(true)
    setPanel(next)
  }
  function closePanel() {
    const trigger = panel === 'files' ? filesButton.current : terminalButton.current
    setPanel(null)
    const activeTrigger = trigger?.offsetWidth ? trigger : moreButton.current
    activeTrigger?.focus({preventScroll: true})
  }
  function dismiss(state: 'minimized' | 'closed') {
    if (expanded) void fullscreen()
    if (state === 'closed') { setPanel(null); setZooms({'home-lab':'fit','edge-node':'fit'}); setActive('home-lab'); setTabs([...desktops]); setNotes(initialNotes) }
    setWindowState(state)
    requestAnimationFrame(() => restoreButton.current?.focus())
  }
  const specialLabel = copy.sendCtrlAltDel.replace(/<\/?(?:keys|cap)>/g, '')

  return <div className="vnc-story" data-window-state={windowState}>
    <figure className="vnc-demo" ref={figureRef}>

      {windowState !== 'open' && <Button ref={restoreButton} variant="outline" onClick={() => {setWindowState('open'); requestAnimationFrame(() => moreButton.current?.focus())}}>{windowState === 'closed' ? copy.openVnc : copy.restore}</Button>}
      <Tabs ref={windowRef} value={active} onValueChange={value=>{if(tabs.includes(value as Desktop))setActive(value as Desktop)}} className="vnc-window" data-clipboard={scene === 'clipboard' || undefined} hidden={windowState !== 'open'} data-expanded={expanded}>
        <header className="vnc-bar" data-visible={chromeVisible}>
          <div className="vnc-lights vnc-capsule">
            <button type="button" aria-label={copy.close} title={copy.close} onClick={() => dismiss('closed')}><X/></button>
            <button type="button" aria-label={copy.minimize} title={copy.minimize} onClick={() => dismiss('minimized')}><Minus/></button>
            <button type="button" aria-label={expanded ? copy.restore : copy.fullscreen} title={expanded ? copy.restore : copy.fullscreen} onClick={fullscreen}>{expanded ? <ChevronsRightLeft/> : <ChevronsLeftRight/>}</button>
          </div>
          <div className="vnc-header-center tunnel-terminal-ui" style={{'--vnc-side-inset':sideInset+'px'} as CSSProperties}>
            <TabsList variant="line" activateOnFocus aria-label={copy.desktop} className="terminal-tab-list vnc-tab-list vnc-capsule">
              {tabs.map(id=><div className="terminal-tab-entry" key={id}>
                <TabsTrigger value={id} title={'demo@127.0.0.1:'+(id==='home-lab'?15900:15901)}><span className="terminal-tab-label">{id}</span></TabsTrigger>
                <Button variant="ghost" size="icon-sm" title={labelsV2[locale].closeTab.replace('{{title}}',id)} aria-label={labelsV2[locale].closeTab.replace('{{title}}',id)} onClick={()=>closeTab(id)}><X/></Button>
              </div>)}
            </TabsList>
          </div>
          <div className="vnc-header-right">
            <div className="vnc-tools vnc-capsule">
              <Button variant="ghost" size="icon-sm" aria-label={labels.zoomOut} title={labels.zoomOut} disabled={zoom === 0.25} onClick={() => setZoom(zoomLevels.findLast(n => n < scale - 0.001) ?? 0.25)}><ZoomOut/></Button>
              <Button variant="ghost" size="icon-sm" aria-label={copy.fit} title={copy.fit} aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}><Scan/></Button>
              <Button variant="ghost" size="icon-sm" aria-label={labels.zoomIn} title={labels.zoomIn} disabled={zoom === 4} onClick={() => setZoom(zoomLevels.find(n => n > scale + 0.001) ?? 4)}><ZoomIn/></Button>
            </div>
            <div className="vnc-tools vnc-capsule">
              {!compact && <><Button ref={filesButton} variant="ghost" size="icon-sm" aria-label={files.title} title={files.title} aria-expanded={panel === 'files'} onClick={() => panel === 'files' ? closePanel() : openPanel('files')}><FolderSync/></Button>
              <Button ref={terminalButton} variant="ghost" size="icon-sm" aria-label={labels.terminal} title={labels.terminal} aria-expanded={panel === 'terminal'} onClick={() => panel === 'terminal' ? closePanel() : openPanel('terminal')}><SquareTerminal/></Button></>}
              <DropdownMenu>
                <DropdownMenuTrigger ref={moreButton} aria-label={files.more} title={files.more} render={<Button variant="ghost" size="icon-sm"/>}><Ellipsis/></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="vnc-options">
                  <DropdownMenuRadioGroup value={mode} onValueChange={setMode} aria-label={copy.renderMode}>
                    <DropdownMenuRadioItem value="quality" closeOnClick><Wallpaper/>{copy.qualityMode}</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="smooth" closeOnClick><Gauge/>{copy.smoothMode}</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                  <DropdownMenuCheckboxItem checked={hideCursor} onCheckedChange={setHideCursor}><MousePointer2Off/>{copy.hideLocalCursor}</DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator/>
                  {compact && <><DropdownMenuItem onClick={() => openPanel('files')}><FolderSync/>{files.title}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openPanel('terminal')}><SquareTerminal/>{labels.terminal}</DropdownMenuItem><DropdownMenuSeparator/></>}
                  <DropdownMenuItem onClick={() => setSpecialKeys(true)}><Keyboard/>{copy.sendCtrlAltDel.split(/<\/?keys>/).map((part,index) => index === 1 ? <span key={index}>{part.split(/<\/?cap>/).map((key,i) => i % 2 ? <kbd key={i}>{key}</kbd> : key)}</span> : part)}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>
        <div className="vnc-viewport" ref={viewport} tabIndex={0} role="region" aria-label={copy.desktop} data-hide-cursor={hideCursor} data-mode={mode}>
          <TabsContent value={active} key={active} className="vnc-desktop-surface" data-desktop={active}>
            <div className="vnc-screen-size" style={{width: guestWidth * scale, height: guestHeight * scale, '--vnc-scale': scale} as CSSProperties}>
              <div className="vnc-screen" data-portrait={portrait} style={{width: guestWidth, height: guestHeight}}>
                <div className="vnc-photo"><div className="vnc-app-title"><ImageIcon size={14}/>{active==='home-lab'?'coast.svg':'dunes.svg'}</div><img src={'/products/oria-tab/assets/wallpapers/'+(active==='home-lab'?'coast':'dunes')+'.svg'} alt="" width="2560" height="1440" loading="lazy"/></div>
                <div className="vnc-note"><label><span className="vnc-app-title"><FileText size={14}/>notes.txt</span><textarea spellCheck={false} value={notes[active]} onChange={event => setNote(event.target.value)}/></label></div>
              </div>
            </div>
          </TabsContent>
        </div>
        {specialKeys && <output className="vnc-key-feedback">{specialLabel}</output>}
        <div className="workspace-dock vnc-panel vnc-files" data-open={panel === 'files'} inert={panel !== 'files'}>
          {filesMounted && <FileWorkspaceDemo initialLayout="split" locale={locale} onClose={closePanel}/>}
        </div>
        <TerminalDock initialDock="right" open={panel === 'terminal'} locale={locale} onClose={closePanel}/>
      </Tabs>

      {scene === 'clipboard' && windowState === 'open' && <div className="vnc-clipboard">
        <label>{files.local} · draft.txt<input type="text" value={localText} onChange={event => setLocalText(event.target.value)}/></label>
        <PanelWalkthrough host={figureRef} locale={locale} scene="clipboard" local={setLocalText} remote={setNote}/>
      </div>}
    </figure>
  </div>
}
