'use client'

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react'
import {useOriaTheme} from '@oriatheme/react'
import {Pause, Play} from 'lucide-react'
import type {Locale} from '@/i18n/config'
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select'
import {DemoPlaybackButton} from './demo-playback'
import {FeatureTour} from './feature-tour'
import {getDemoCopy} from './demo-copy'
import {getSimulationCopy} from './simulation'
import {workspaceGuide} from './workspace-guide'
import './ssh-workspace.css'

const scenes = ['map','hosts','users','services','forwards','logs'] as const
type Scene = typeof scenes[number]
const signals = ['stopped','listening','traffic'] as const
type Signal = typeof signals[number]

function NativeWorkspace({locale,scene}: {locale:Locale; scene:Scene}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const bounds = useRef<HTMLDivElement>(null)
  const {snapshot} = useOriaTheme()
  const copy = getDemoCopy(locale), sim = getSimulationCopy(locale)
  const [ready,setReady] = useState(false)
  const [scale,setScale] = useState(0)
  const [paused,setPaused] = useState(false)
  const [visible,setVisible] = useState(true)
  const [signal,setSignal] = useState<Signal>('stopped')
  const label = (value:Signal) => value==='traffic'?workspaceGuide[locale].traffic:copy[value]
  const send = useCallback((message: Record<string,unknown>)=>{
    // A sandboxed frame has an opaque origin. Only the owned frame receives site state.
    frame.current?.contentWindow?.postMessage({type:'oria-ssh-preview', ...message},'*')
  },[])
  useLayoutEffect(()=>{
    const element=bounds.current!
    const observer=new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width
      if (width) setScale(Math.min(1,width/(width<500?680:1080)))
    })
    observer.observe(element)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(bounds.current!)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    function receive(event: MessageEvent) {
      if (event.source!==frame.current?.contentWindow) return
      if (event.data?.type==='oria-ssh-ready') setReady(true)
      if (event.data?.type==='oria-ssh-signal' && signals.includes(event.data.signal)) setSignal(event.data.signal)
      if (event.data?.type==='oria-ssh-section' && ['files','terminal','vnc'].includes(event.data.section)) {
        const section = document.getElementById(event.data.section)
        section?.scrollIntoView({block:'start'})
        section?.focus({preventScroll:true})
      }
    }
    window.addEventListener('message',receive)
    return ()=>window.removeEventListener('message',receive)
  },[])
  useEffect(()=>{
    if (ready) send({theme:snapshot.resolvedTheme.variables,dark:snapshot.resolvedMode==='dark',notice:sim.note})
  },[ready,snapshot,send,sim.note])
  useEffect(()=>{if (ready && scale) send({frameScale:scale})},[ready,scale,send])
  useEffect(()=>{if (ready) send({scene})},[ready,scene,send])
  useEffect(()=>{if (ready) send({paused:paused||!visible})},[ready,paused,visible,send])
  return <div className="tunnel-demo-composition">
    <div ref={bounds} className="tunnel-demo-window ssh-preview-window" style={{'--frame-scale':scale||1} as CSSProperties}>
      {scale>0&&<iframe key={locale} ref={frame} title={'OriaSSH 1.0 · '+copy.map} sandbox="allow-scripts allow-forms"
        src={'/products/oria-ssh/workspace/index.html?lang='+locale}/>}
    </div>
    <div className="demo-simulation-controls">
      <div className="demo-state-field"><span>{sim.label}</span>
        <Select disabled={!ready} value={signal} onValueChange={value=>{if(value) send({signal:value})}}>
          <SelectTrigger aria-label={'JupyterLab · '+sim.label} className="demo-state-trigger"><SelectValue>{label(signal)}</SelectValue></SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false} className="demo-state-options">{signals.map(value=><SelectItem key={value} value={value}>{label(value)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <small>{sim.note}</small>
      <span className="workspace-playback">{(scene==='users'||scene==='forwards') && <DemoPlaybackButton locale={locale} mode="done" onClick={()=>{setPaused(false);send({scene})}}/>}<button type="button" className="walkthrough-control" aria-label={paused?sim.resume:sim.pause}
        aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?<Play/>:<Pause/>}</button></span>
    </div>
  </div>
}

export function WorkspaceTour({locale}: {locale: Locale}) {
  const copy = getDemoCopy(locale), guide = workspaceGuide[locale]
  const features = [
    {title:copy.map,description:[copy.hosts,copy.services,copy.forwards].join(' → ')},
    {title:copy.hosts,description:guide.host}, {title:guide.usersTitle,description:guide.users}, {title:copy.services,description:guide.service},
    {title:copy.forwards,description:guide.forward}, {title:guide.logTitle,description:guide.logs},
  ]
  return <FeatureTour strip scenes={scenes} features={features}>{active=>
    <NativeWorkspace key={locale} locale={locale} scene={scenes[active]}/>
  }</FeatureTour>
}
