import './environment'
import React, {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {MotionConfig} from 'motion/react'
import i18n from '@/i18n'
import '@/lib/keyboard-focus'
import '@/styles/globals.css'
import '@/styles/tunnel.css'
import '@xyflow/react/dist/style.css'
import './file-anchors.css'
import {OriaAideThemeProvider} from '@/components/theme/aide-theme-provider'
import {App} from '@/App'
import {guidePlayback, selectScene, manualSignal} from './guide'

// Align the centers of the 289px edge host, 164px local card and 374px service host.
const layout = {
  'host:edge': {x:0, y:42.5},
  local: {x:540, y:105},
  'host:lab': {x:848, y:0},
}
localStorage.setItem('oria-tunnel-layout',JSON.stringify(layout))
function Preview() {
  useEffect(()=>{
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
    }
    window.addEventListener('message',receive)
    parent.postMessage({type:'oria-ssh-ready'},'*')
    return ()=>{document.removeEventListener('visibilitychange',syncPlayback);window.removeEventListener('message',receive)}
  },[])
  return <App/>
}
document.documentElement.lang=i18n.language
createRoot(document.getElementById('root')).render(<OriaAideThemeProvider><MotionConfig reducedMotion="user"><Preview/></MotionConfig></OriaAideThemeProvider>)
