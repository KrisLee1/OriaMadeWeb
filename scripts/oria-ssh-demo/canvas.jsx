import './environment'
import React, {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MotionConfig} from 'motion/react'
import i18n, {i18nReady} from '@/i18n'
import '@/lib/keyboard-focus'
import '@/styles/globals.css'
import '@/styles/tunnel.css'
import '@xyflow/react/dist/style.css'
import './file-anchors.css'
import {OriaAideThemeProvider} from '@/components/theme/aide-theme-provider'
import {VncDesktop} from '@/features/vnc/VncDesktop'
import {openDesktop} from './vnc-fixture'
import {App} from '@/App'
import {applyThemeAction} from '@/features/agent/theme'
import template from '@/components/theme/cli-template.json'
import {completeStep} from './agent-fixture'
import {applyAgentStep,emit} from './memory'
import {useOriaTheme} from '@oriatheme/react'
import {guidePlayback, selectScene, manualSignal} from './guide'

// Align the centers of the 289px edge host, 164px local card and 374px service host.
const layout = {
  'host:edge': {x:0, y:42.5},
  local: {x:540, y:105},
  'host:lab': {x:848, y:0},
}
localStorage.setItem('oria-tunnel-layout',JSON.stringify(layout))
function Preview() {
  const {runtime}=useOriaTheme()
  const [viewer,setViewer]=useState(false)
  useEffect(()=>{
    const closeViewer=()=>setViewer(false)
    window.addEventListener('website-close-viewer',closeViewer)
    let paused = false
    function syncPlayback() {
      guidePlayback(paused || document.hidden)
      document.querySelectorAll('.react-flow__edges svg, svg.react-flow__edges').forEach(svg=>{
        if (paused || document.hidden) svg.pauseAnimations()
        else svg.unpauseAnimations()
      })
    }
    document.addEventListener('visibilitychange',syncPlayback)
    function receive(event) {
      if (event.source!==parent || event.data?.type!=='oria-ssh-preview') return
      const {theme, dark, scene, signal, notice} = event.data
      if (event.data.frameScale>0) document.documentElement.style.setProperty('--cursor-scale',1/event.data.frameScale)
      if (theme) {
        for (const [name,value] of Object.entries(theme)) {
          if (name.startsWith('--oria-') && typeof value==='string') document.documentElement.style.setProperty(name,value)
        }
        document.documentElement.classList.toggle('dark',dark)
        document.documentElement.style.colorScheme=dark?'dark':'light'
      }
      if (typeof event.data.paused==='boolean') {paused=event.data.paused; syncPlayback()}
      if (notice) document.getElementById('root').dataset.notice=notice
      if (['stopped','listening','traffic'].includes(signal)) manualSignal(signal)
      if (scene) selectScene(scene)
      if (event.data.agentDone) completeStep(emit)
      if (typeof event.data.agentStory==='string') {
        if(event.data.agentStep?.effect==='createTheme') {
          const colors={...template.modes.dark,...event.data.agentStep.palette}
          applyThemeAction(runtime,{action:'create',name:'Harbor',source:JSON.stringify({...template,modes:{light:colors,dark:colors}})})
        }
        if(event.data.agentStep?.effect==='theme'){
          for(const name of [...document.documentElement.style])if(name.startsWith('--oria-'))document.documentElement.style.removeProperty(name)
          applyThemeAction(runtime,{action:'use',id:'harbor'})
        }
        const effect=event.data.agentStep?.effect
        if(effect==='vnc'||effect==='vncEdge'){
          openDesktop(effect==='vnc'?'lab':'edge')
          setViewer(true)
        }
        applyAgentStep(event.data.agentStory,event.data.agentStep)
      }
    }
    window.addEventListener('message',receive)
    parent.postMessage({type:'oria-ssh-ready'},'*')
    return ()=>{window.removeEventListener('website-close-viewer',closeViewer);document.removeEventListener('visibilitychange',syncPlayback);window.removeEventListener('message',receive)}
  },[runtime])
  useEffect(()=>{
    if(!viewer)return
    const interrupt=event=>{if(event.isTrusted)parent.postMessage({type:'oria-agent-interrupt'},'*')}
    // The titlebar is portalled out of the tab panels. Keep arrow focus in its visible strip.
    function focusTab(event){
      const tab=event.target.closest?.('.vnc-tab-list [role=tab]')
      if(!tab || event.altKey || event.metaKey || event.ctrlKey)return
      const tabs=[...tab.closest('[role=tablist]').querySelectorAll('[role=tab]')]
      const index=tabs.indexOf(tab)
      const destinations={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1}
      if(!Object.hasOwn(destinations,event.key))return
      event.preventDefault()
      event.stopPropagation()
      tabs[destinations[event.key]].focus()
    }
    for(const name of ['pointerdown','keydown','wheel'])document.addEventListener(name,interrupt,{capture:true,passive:true})
    document.addEventListener('keydown',focusTab,true)
    return ()=>{
      document.removeEventListener('keydown',focusTab,true)
      for(const name of ['pointerdown','keydown','wheel'])document.removeEventListener(name,interrupt,true)
    }
  },[viewer])
  return viewer?<VncDesktop/>:<App/>
}
void i18nReady.then(()=>{
document.documentElement.lang=i18n.language
createRoot(document.getElementById('root')).render(<OriaAideThemeProvider><MotionConfig reducedMotion="user"><Preview/></MotionConfig></OriaAideThemeProvider>)
})
