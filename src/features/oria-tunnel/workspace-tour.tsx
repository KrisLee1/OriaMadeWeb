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

import {v2DemoCopy} from './v2-demo-copy'
import type {AgentStep,AgentStory} from './agent-stories'
import labels from './locales/v2.json'

const scenes = ['map','activity','project','hosts','users','services','forwards','logs'] as const
type Scene = typeof scenes[number]
const signals = ['stopped','listening','traffic'] as const
type Signal = typeof signals[number]

export function NativeWorkspace({locale,scene,agentStep,agentStory,onDecision,onInterrupt,onReady,agentDone,pausedAgent=false}: {
  locale:Locale;scene:Scene;agentStep?:AgentStep;agentStory?:AgentStory;pausedAgent?:boolean;
  onDecision?:(decision:'allow'|'deny')=>void;onInterrupt?:()=>void;onReady?:()=>void;agentDone?:boolean
}) {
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
      const {width,height}=entry.contentRect
      // Preserve the desktop's minimum 760 × 520 viewport inside smaller preview cards.
      if (width && height) setScale(agentStory?Math.min(1,width/760,height/520):Math.min(1,width/(width<500?680:1080)))
    })
    observer.observe(element)
    return ()=>observer.disconnect()
  },[agentStory])
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(bounds.current!)
    return ()=>observer.disconnect()
  },[agentStory])
  useEffect(()=>{
    function receive(event: MessageEvent) {
      if (event.source!==frame.current?.contentWindow) return
      if (event.data?.type==='oria-agent-decision' && ['allow','deny'].includes(event.data.decision)) onDecision?.(event.data.decision)
      if (event.data?.type==='oria-agent-interrupt') onInterrupt?.()
      if (event.data?.type==='oria-ssh-ready') {setReady(true);onReady?.()}
      if (event.data?.type==='oria-ssh-signal' && signals.includes(event.data.signal)) setSignal(event.data.signal)
      if (event.data?.type==='oria-ssh-section' && ['files','terminal','vnc'].includes(event.data.section)) {
        const section = document.getElementById(event.data.section)
        section?.scrollIntoView({block:'start'})
        section?.focus({preventScroll:true})
      }
    }
    window.addEventListener('message',receive)
    return ()=>window.removeEventListener('message',receive)
  },[onDecision,onInterrupt,onReady])
  useEffect(()=>{
    if (ready) send({theme:snapshot.resolvedTheme.variables,dark:snapshot.resolvedMode==='dark',notice:sim.note})
  },[ready,snapshot,send,sim.note])
  useEffect(()=>{if (ready && scale) send({frameScale:scale})},[ready,scale,send])
  useEffect(()=>{if (ready) send({scene})},[ready,scene,send])
  useEffect(()=>{if (ready && agentStory) send({agentStory,agentStep:agentStep??null})},[ready,agentStory,agentStep,send])
  useEffect(()=>{if (ready) send({paused:paused||pausedAgent||!visible})},[ready,paused,pausedAgent,visible,send])
  useEffect(()=>{if(ready && agentDone)send({agentDone:true})},[ready,agentDone,send])
  return <div className="tunnel-demo-composition">
    <div ref={bounds} className="tunnel-demo-window ssh-preview-window" style={{'--frame-scale':scale||1} as CSSProperties}>
      {scale>0&&<iframe loading={agentStory?"eager":"lazy"} key={locale} ref={frame} title={'OriaSSH 2.0 · '+(agentStory?'Agent CLI':copy.map)} sandbox="allow-scripts allow-forms"
        src={'/products/oria-ssh/workspace/index.html?lang='+locale+(agentStory?'&story='+agentStory:'')}/>}
    </div>
    {!agentStory && <div className="demo-simulation-controls">
      <div className="demo-state-field"><span>{sim.label}</span>
        <Select disabled={!ready} value={signal} onValueChange={value=>{if(value) send({signal:value})}}>
          <SelectTrigger aria-label={'JupyterLab · '+sim.label} className="demo-state-trigger"><SelectValue>{label(signal)}</SelectValue></SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false} className="demo-state-options">{signals.map(value=><SelectItem key={value} value={value}>{label(value)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <small>{sim.note}</small>
      <span className="workspace-playback">{(scene==='users'||scene==='forwards') && <DemoPlaybackButton locale={locale} mode="done" onClick={()=>{setPaused(false);send({scene})}}/>}<button type="button" className="walkthrough-control" aria-label={paused?sim.resume:sim.pause}
        aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?<Play/>:<Pause/>}</button></span>
    </div>}
  </div>
}

export function WorkspaceTour({locale}: {locale: Locale}) {
  const copy = getDemoCopy(locale), guide = workspaceGuide[locale]
  const features = [
    {title:copy.map,description:[copy.hosts,copy.services,copy.forwards].join(' → ')},
    {title:labels[locale].activity,description:v2DemoCopy[locale].activity}, {title:labels[locale].project,description:v2DemoCopy[locale].project},
    {title:copy.hosts,description:guide.host}, {title:guide.usersTitle,description:guide.users}, {title:copy.services,description:guide.service},
    {title:copy.forwards,description:guide.forward}, {title:guide.logTitle,description:guide.logs},
  ]
  return <FeatureTour agent={{locale,stories:{map:'canvas',activity:'project',project:'project',hosts:'onboarding',users:'hosts',services:'templates',forwards:'ports'}}} strip scenes={scenes} features={features}>{active=>
    <NativeWorkspace key={locale} locale={locale} scene={scenes[active]}/>
  }</FeatureTour>
}
