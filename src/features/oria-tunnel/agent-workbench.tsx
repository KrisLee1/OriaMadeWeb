'use client'

import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ChevronDown,ChevronRight,Pause,Play} from 'lucide-react'
import {Collapsible} from '@base-ui/react/collapsible'
import {FeatureTour} from './feature-tour'
import {Button} from '@/components/ui/button'
import {Select,SelectContent,SelectGroup,SelectItem,SelectLabel,SelectTrigger,SelectValue} from '@/components/ui/select'
import type {Locale} from '@/i18n/config'
import {agentGroups,agentStories,featuredStages,harborPalette,isFeaturedStory,type FeaturedStory,type AgentStory,type AgentStep} from './agent-stories'
import {NativeWorkspace} from './workspace-tour'
import {getDemoCopy} from './demo-copy'
import {getFileDemoCopy} from './file-demo-copy'
import {getSimulationCopy} from './simulation'
import {DemoPlaybackButton} from './demo-playback'
import labels from './locales/v2.json'
import './agent-workbench.css'

const taskGroups = {
  setup: ['onboarding','templates','ports','theme'],
  work: ['shared','project','deploy','notebook'],
} as const satisfies Record<string,readonly FeaturedStory[]>
const commandLine=(step:AgentStep)=>'oriassh '+(/^transfer (upload|download|between) /.test(step.command)?'--no-wait ':'')+step.command+(step.stdin?` <<'CMD'\n${step.stdin}\nCMD`:'')
const needsReview=(effect?:string)=>['review','fileReview','editProject','hostReview','deleteReview','pair'].includes(effect??'')
export function AgentWorkbench({locale}:{locale:Locale}) {
  const [entry,setEntry]=useState<{id:AgentStory;run:number}>({id:'onboarding',run:0})
  const [story,setStory]=useState<AgentStory>(entry.id)
  const [replay,setReplay]=useState<{id:AgentStory;run:number}>({id:'onboarding',run:0})
  const [caption,setCaption]=useState<HTMLDivElement|null>(null)
  const select=useCallback((id:AgentStory)=>{setEntry(previous=>({id,run:previous.run+1}));setStory(id)},[])
  const group=(taskGroups.work as readonly AgentStory[]).includes(entry.id) ||
    ['directory','multiline','exec','delete','files','folders','relay','transfer','vnc'].includes(entry.id)?'work':'setup'
  const cards=useMemo<readonly AgentStory[]>(()=>{
    const base:readonly AgentStory[]=taskGroups[group]
    return base.includes(entry.id)?base:[...base,entry.id]
  },[entry.id,group])
  const showCard=useCallback((index:number)=>setStory(cards[index]),[cards])
  useEffect(()=>{
    const open=(event:Event)=>{const id=(event as CustomEvent<AgentStory>).detail;if(Object.hasOwn(agentStories,id))select(id)}
    window.addEventListener('oria-agent-story',open)
    return ()=>window.removeEventListener('oria-agent-story',open)
  },[select])
  const words=labels[locale],copy=getDemoCopy(locale)
  const names={workspace:copy.map,terminal:copy.terminal,project:words.projectGroup,files:getFileDemoCopy(locale).title,vnc:'VNC'}
  return <div id="agent-workbench" className="agent-workbench" tabIndex={-1}>
    <div className="agent-story-picker">
      <div className="agent-task-nav" role="group" aria-label="Agent CLI">
        {(['setup','work'] as const).map(id=><Button key={id} variant="ghost" aria-pressed={group===id} onClick={()=>select(taskGroups[id][0])}>{words[id]}</Button>)}
      </div>
      <Select value={story} onValueChange={id=>{if(id && Object.hasOwn(agentStories,id))select(id as AgentStory)}}>
        <SelectTrigger aria-label={words.all}><SelectValue>{words.all}</SelectValue></SelectTrigger>
        <SelectContent className="agent-all-options" align="end" alignItemWithTrigger={false}>
          {Object.entries(agentGroups).map(([group,ids])=><SelectGroup key={group}>
            <SelectLabel>{names[group as keyof typeof names]}</SelectLabel>
            {ids.map(id=><SelectItem key={id} value={id}>{words.stories[id]}</SelectItem>)}
          </SelectGroup>)}
        </SelectContent>
      </Select>
    </div>
    <FeatureTour key={entry.run} showCaption={false} features={cards.map(id=>({title:isFeaturedStory(id)?words.featured[id].title:words.stories[id],description:isFeaturedStory(id)?words.stories[id]:''}))}
      scenes={cards} initialIndex={cards.indexOf(entry.id)} onSceneChange={showCard}>
      {index=><AgentSequence key={cards[index]+replay.run} locale={locale} story={cards[index]} caption={caption}
        requested={(entry.run>0 && entry.id===cards[index]) || (replay.run>0 && replay.id===cards[index])} replay={()=>setReplay(previous=>({id:cards[index],run:previous.run+1}))}/>}
    </FeatureTour>
    <div ref={setCaption}/>

  </div>
}

// These tasks run with the example hosts' existing grants, so the introduction
// can cycle without answering an approval on the visitor's behalf.
const heroTasks = ['shared','templates','ports','deploy'] as const satisfies readonly FeaturedStory[]

export function AgentHero({locale}:{locale:Locale}) {
  const [round,setRound]=useState(0)
  const next=useCallback(()=>setRound(value=>value+1),[])
  return <AgentSequence key={round} locale={locale} story={heroTasks[round%heroTasks.length]}
    requested={round>0} replay={next} onNext={next}/>
}

function AgentSequence({locale,story,requested,caption,replay,onNext}:{
  locale:Locale;story:AgentStory;requested:boolean;caption?:HTMLDivElement|null;replay:()=>void;onNext?:()=>void
}) {
  const hero=Boolean(onNext)
  const steps=agentStories[story],words=labels[locale],sim=getSimulationCopy(locale)
  const root=useRef<HTMLDivElement>(null)
  const [playing,setPlaying]=useState(requested),[visible,setVisible]=useState(false)
  const [index,setIndex]=useState(0),[elapsed,setElapsed]=useState(0),[done,setDone]=useState(false)
  const [decision,setDecision]=useState<'allow'|'deny'|null>(null)
  const [frameReady,setFrameReady]=useState(false)
  const nativeReady=useCallback(()=>setFrameReady(true),[])
  const [reduced,setReduced]=useState(false)
  const step=steps[index],line=commandLine(step)
  const typing=hero || reduced?0:Math.min(1300,Math.max(420,line.length*18))
  const applied=frameReady && (hero || elapsed>0) && elapsed>=typing
  const waiting=applied && needsReview(step.effect) && !decision
  const blocked=decision==='deny'
  const resultReady=applied && !waiting && !blocked && elapsed>=typing+(hero?1500:540)
  const executed=applied?index:index-1
  const cue=executed>=0?steps[executed]:undefined
  const ready=frameReady
  const interrupt=useCallback(()=>{if(!waiting)setPlaying(false)},[waiting])
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(media.matches)
    if(!media.matches)setPlaying(true)
    const motion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false)}
    let inView=false
    const sync=()=>setVisible(inView && !document.hidden)
    const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()})
    observer.observe(root.current!)
    document.addEventListener('visibilitychange',sync)
    media.addEventListener('change',motion)
    return ()=>{observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',sync)}
  },[])
  useEffect(()=>{
    if(!ready||!playing||!visible||waiting||done||blocked)return
    let last=performance.now()
    const timer=window.setInterval(()=>{
      const now=performance.now()
      const delta=Math.min(now-last,160)
      setElapsed(value=>value+delta)
      last=now
    },60)
    return ()=>clearInterval(timer)
  },[ready,playing,visible,waiting,done,blocked])
  useEffect(()=>{
    if(!ready||!playing||!visible||waiting||blocked||done||elapsed<typing+(hero?2750:1850))return
    if(index===steps.length-1){
      if(onNext)onNext()
      else {setDone(true);setPlaying(false)}
    }
    else {setIndex(i=>i+1);setElapsed(0);setDecision(null)}
  },[ready,elapsed,typing,playing,visible,waiting,blocked,done,index,steps.length,hero,onNext])
  const toggle=()=>done||blocked?replay():setPlaying(on=>!on)

  const [detailsOpen,setDetailsOpen]=useState(false)
  const list=useRef<HTMLDivElement>(null)
  useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight},[detailsOpen,index,applied,resultReady,decision,done])
  const screen=useMemo(()=><NativeWorkspace locale={locale} scene="map" agentStep={cue} agentStory={story} onDecision={setDecision} onReady={nativeReady} onInterrupt={interrupt} agentDone={resultReady} pausedAgent={!playing || !visible}/>,
    [locale,story,cue,nativeReady,interrupt,resultReady,playing,visible])
  const featured=isFeaturedStory(story)?words.featured[story]:null
  const stage=isFeaturedStory(story)?featuredStages[story].filter(start=>start<=index).length-1:0
  const message=blocked?words.rejected:waiting?words.review:done?featured?.outcome:null
  return <div ref={root} className={hero?'ssh-hero-sequence':'agent-sequence'} data-ready={frameReady} data-story={story} data-step={index} data-playing={playing&&!blocked} data-waiting={waiting}>
    {caption && createPortal(<Collapsible.Root className="agent-console" onOpenChange={setDetailsOpen}>
      <div className="agent-caption-bar">
        <p className="agent-request">{words.stories[story]}</p>
        <div className="agent-caption-progress">
          <span className="agent-count">{index+1} / {steps.length}</span>
          {message
            ? <span role="status" className="agent-task-result" data-review={waiting}>{message}</span>
            : featured && <span className="agent-current-stage">{featured.stages[stage]}</span>}
        </div>
        <div className="agent-controls">
          <DemoPlaybackButton locale={locale} mode={done||blocked?'done':playing?'playing':'paused'} onClick={toggle}/>
          <Collapsible.Trigger className="agent-details-trigger">{words.details}<ChevronDown size={14} aria-hidden="true"/></Collapsible.Trigger>
        </div>
      </div>
      <Collapsible.Panel className="agent-log-details">
        <div className="agent-detail-heading"><strong>CLI</strong>
          {!done && !blocked && <DemoPlaybackButton locale={locale} mode="done" onClick={replay}/>}
        </div>
        {story==='theme' && <figure className="agent-palette">
          <figcaption>harbor.json</figcaption>
          {Object.entries(harborPalette).map(([token,color])=><span key={token} title={token}>
            <i style={{backgroundColor:color}} aria-hidden="true"/><code>{color}</code>
          </span>)}
        </figure>}
          <div className="agent-command-log" ref={list} tabIndex={0} aria-label="oriassh">
            {steps.slice(0,index+1).map((item,i)=>{
              const current=i===index
              const command=commandLine(item)
              const shown=current && !applied?command.slice(0,Math.floor(command.length*elapsed/Math.max(1,typing))):command
              return <div key={i} className="agent-command" data-current={current}>
                <div><ChevronRight aria-hidden="true"/><code aria-label={command}>{shown || ' '}</code></div>
                {(!current || waiting || blocked || resultReady) && <pre>{current && blocked?words.rejected:current && waiting?words.waiting:item.result}</pre>}
              </div>
            })}
          </div>
        <small>{words.sample}</small>
      </Collapsible.Panel>
    </Collapsible.Root>,caption)}
    <div className={hero?'ssh-hero-screen':'agent-screen'} onPointerDownCapture={()=>{if(!waiting)setPlaying(false)}} onKeyDownCapture={()=>{if(!waiting)setPlaying(false)}}>
      {screen}
    </div>
    {hero && featured && <div className="ssh-hero-playback">
      <div><strong>Codex · {featured.title}</strong><span>{resultReady && index===steps.length-1?featured.outcome:featured.stages[stage]}</span></div>
      <Button size="icon-sm" variant="ghost" aria-label={playing?sim.pause:sim.resume} aria-pressed={playing} onClick={toggle}>{playing?<Pause/>:<Play/>}</Button>
    </div>}
  </div>
}
