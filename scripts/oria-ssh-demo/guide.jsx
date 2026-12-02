import React, {useEffect, useRef} from 'react'
import {MousePointer2} from 'lucide-react'
import {createPortal} from 'react-dom'
import './guide.css'
import {useReactFlow} from '@xyflow/react'
import {projectReview} from './agent-fixture'
import {closeReview} from '@/features/agent/project'
import {demoSignal, emit} from './memory'

const events = new EventTarget()
let selected = 'map'
let paused = false
export function selectScene(scene) {
  selected = scene
  events.dispatchEvent(new Event('scene'))
}
export function guidePlayback(value) {
  paused = value
  events.dispatchEvent(new Event('playback'))
}
export function manualSignal(value) {
  events.dispatchEvent(new Event('interrupt'))
  demoSignal(value)
}

const lab = '[data-link-host="lab"]'
const notebook = '[data-canvas-service="web"]'
const local = '.local-card'
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = t => t*t*(3-2*t)
const lerp = (a,b,t) => a+(b-a)*t

// Measure the visible cards in flow coordinates so manual pans and node moves carry into the tour.
function destination(flow, scene) {
  const surface = document.querySelector('.react-flow')
  const selectors = {map:'.react-flow__node .tunnel-card', hosts:lab, staging:'[data-link-host="staging"]', edge:'[data-link-host="edge"]', users:lab+' .card-heading', logs:lab, services:notebook, forwards:local+', '+notebook}
  const cards = [...document.querySelectorAll(selectors[scene])]
  if (!surface || !cards.length) return
  const boxes = cards.map(card=>card.getBoundingClientRect())
  const first = flow.screenToFlowPosition({x:Math.min(...boxes.map(b=>b.left)), y:Math.min(...boxes.map(b=>b.top))})
  const last = flow.screenToFlowPosition({x:Math.max(...boxes.map(b=>b.right)), y:Math.max(...boxes.map(b=>b.bottom))})
  const width = surface.clientWidth, height = surface.clientHeight
  const maxZoom = {map:1,staging:1.25,edge:1.25,hosts:1.25,users:1.55,logs:1.15,services:1.5,forwards:1.15}[scene]
  const zoom = Math.max(.2, Math.min(maxZoom, width*.92/(last.x-first.x), (height-128)/(last.y-first.y)))
  return {x:(width-(first.x+last.x)*zoom)/2, y:(height-32-(first.y+last.y)*zoom)/2, zoom}
}

// Draw the left segment of the desktop cubic directly. Its last control polygon
// point is also the cursor hotspot, with no mask or second stroke to synchronize.
function notebookDrag() {
  const track = document.querySelector('[data-forward-edge="web"]')
  const route = track?.getAttribute('d')
  const coords = route?.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.map(Number)
  if (coords?.length!==8 || !coords.every(Number.isFinite)) return
  const [x0,y0,x1,y1,x2,y2,x3,y3] = coords
  const marker = track.getAttribute('marker-end')
  track.removeAttribute('marker-end')
  track.dataset.guideDrawing = ''
  track.closest('.react-flow__edge').classList.remove('website-wire-preparing')
  return {
    draw(t) {
      // De Casteljau subdivision preserves the original curve and native dash spacing.
      const ax=lerp(x0,x1,t), ay=lerp(y0,y1,t)
      const bx=lerp(x1,x2,t), by=lerp(y1,y2,t)
      const cx=lerp(x2,x3,t), cy=lerp(y2,y3,t)
      const dx=lerp(ax,bx,t), dy=lerp(ay,by,t)
      const ex=lerp(bx,cx,t), ey=lerp(by,cy,t)
      const tip=new DOMPoint(lerp(dx,ex,t),lerp(dy,ey,t))
      track.setAttribute('d', 'M'+x0+','+y0+' C'+ax+','+ay+' '+dx+','+dy+' '+tip.x+','+tip.y)
      return tip.matrixTransform(track.getScreenCTM())
    },
    finish() {
      track.setAttribute('d',route)
      if (marker) track.setAttribute('marker-end',marker)
      delete track.dataset.guideDrawing
    },
  }
}

export function WebsiteGuide({setLogHost,setSettings}) {
  const flow = useReactFlow()
  const cursor = useRef(null)
  const agentScene = new URLSearchParams(location.search).has('story')
  const agentView = useRef(agentScene ? {cameraScene:'map'} : null)
  const activityInitialized = useRef(false)
  useEffect(()=>{
    let camera = 0, clock = 0, elapsed = 0, previous = 0
    let drag, steps = [], openedMenu, initialized = false
    const menu = '.host-credential-menu'

    let point, flight, pressedUntil = 0
    const endpoint = '.host-rule-type[data-rule-endpoint="web"]'
    const key = lab+' button:has(.lucide-key-round)'
    const alternate = menu+' [role="menuitemradio"][aria-checked="false"]'
    const start = '.endpoint-actions button:has(.lucide-play)'
    const halt = '.endpoint-actions button:has(.lucide-square)'
    function position(p) {
      point = p
      cursor.current.removeAttribute('hidden')
      cursor.current.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0)'
      cursor.current.firstElementChild.dataset.pressed = String(!!drag || elapsed < pressedUntil)
    }
    function aim(selector, duration=520) {
      const target = document.querySelector(selector)
      if (!target) return
      const box = target.getBoundingClientRect()
      const end = {x:box.x+box.width/2,y:box.y+box.height/2}
      const origin = point ?? {x:end.x-40,y:end.y+34}
      flight = {origin,end,at:elapsed,duration}
    }
    function press(selector) {
      const button = document.querySelector(selector)
      if (!button) return
      const box = button.getBoundingClientRect()
      flight = null
      pressedUntil = elapsed+160
      position({x:box.x+box.width/2,y:box.y+box.height/2})
      button.click()
    }
    function stop() {
      cancelAnimationFrame(camera)
      cancelAnimationFrame(clock)
      clock = 0
      steps = []
      if (drag) { drag.finish(); drag = null }
      document.querySelector('.website-wire-preparing')?.classList.remove('website-wire-preparing')
      flight = null; point = null; pressedUntil = 0
      cursor.current?.setAttribute('hidden','')
    }
    function closeGuideMenu() {
      if (openedMenu?.getAttribute('aria-expanded')==='true') openedMenu.click()
      openedMenu = null
    }
    function tick(now) {
      clock = 0
      if (paused) return
      elapsed += previous ? Math.max(0,now-previous) : 0
      previous = now
      while (steps.length && elapsed>=steps[0][0]) steps.shift()[1]()
      if (drag) position(drag.draw(reduced()?1:ease(Math.min(1,(elapsed-1150)/1550))))
      else if (flight) {
        const t = reduced()?1:ease(Math.min(1,(elapsed-flight.at)/flight.duration))
        position({x:lerp(flight.origin.x,flight.end.x,t),y:lerp(flight.origin.y,flight.end.y,t)})
      } else if (point) position(point)
      if (steps.length) clock = requestAnimationFrame(tick)
    }
    function playback() {
      cancelAnimationFrame(clock)
      previous = 0
      if (!paused && steps.length) clock = requestAnimationFrame(tick)
    }
    function openInitialActivity() {
      if (activityInitialized.current) return
      const trigger = document.querySelector('[data-agent-activity-entry]')
      if (!trigger) return
      activityInitialized.current = true
      if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
    }
    function enter() {
      if (agentView.current) {
        openInitialActivity()
        const target = destination(flow, agentView.current.cameraScene)
        if (target) void flow.setViewport(target, {duration:0})
        return
      }
      stop()
      closeGuideMenu()
      window.dispatchEvent(new Event('website-dismiss-endpoint'))
      const scene = selected
      setLogHost(null)
      if (!flow.viewportInitialized || !document.querySelector(lab)?.getBoundingClientRect().width) return
      closeReview()
      setSettings(null)
      const trigger = document.querySelector('[data-agent-activity-entry]')
      const agentScene = scene === 'activity' || scene === 'project'
      projectReview(scene === 'project', emit)
      if (trigger && agentScene !== (trigger.getAttribute('aria-expanded') === 'true')) trigger.click()
      const target = destination(flow,agentScene ? 'map' : scene)
      if (!target) return
      const initial = flow.getViewport()
      const started = performance.now()
      const duration = initialized && !reduced()?700:0
      initialized = true
      function move(now) {
        const t = duration ? Math.min(1,Math.max(0,now-started)/duration) : 1
        const p = ease(t)
        void flow.setViewport({x:lerp(initial.x,target.x,p),y:lerp(initial.y,target.y,p),zoom:lerp(initial.zoom,target.zoom,p)})
        if (t<1) camera = requestAnimationFrame(move)
        else if (scene==='logs') setLogHost('lab')
      }
      move(started)
      if (scene==='users') {
        steps = [
          [720,()=>aim(key,400)],
          [1160,()=>{openedMenu=document.querySelector(key);press(key)}],
          [1570,()=>aim(alternate)],
          [2600,()=>{press(alternate);closeGuideMenu()}],
          [3100,stop],
        ]
      }
      if (scene==='forwards') {
        const edge = document.querySelector('.react-flow__edge[data-id="web"]')
        if (!edge) return
        if (!edge.classList.contains('connection-stopped')) demoSignal('stopped')
        edge.classList.add('website-wire-preparing')
        steps = [
          [720,()=>aim(local+' .connection-port[data-rule-endpoint="web"]',400)],
          [1150,()=>{flight=null;drag=notebookDrag()}],
          [2730,()=>{if (drag) {position(drag.draw(1));drag.finish();drag=null}}],
          [2900,()=>aim(endpoint,380)],
          [3350,()=>press(endpoint)],
          [3650,()=>aim(start)],
          [4400,()=>press(start)],
          [5550,()=>demoSignal('traffic')],
          [6400,()=>aim(endpoint)],
          [7050,()=>press(endpoint)],
          [7360,()=>aim(halt)],
          [8110,()=>press(halt)],
          [9400,()=>{window.dispatchEvent(new Event('website-dismiss-endpoint'));stop()}],
        ]
      }
      elapsed = 0
      playback()
    }
    // Wait for the native graph's first non-empty measurement before taking the overview.
    const ready = new MutationObserver(()=>{
      if (!flow.viewportInitialized || !document.querySelector('.react-flow__edge [data-forward-edge]')) return
      ready.disconnect()
      enter()
    })
    ready.observe(document.getElementById('root'),{subtree:true,childList:true,attributes:true,attributeFilter:['d']})
    let agentCamera=0
    function showAgent(event) {
      const {effect,story}=event.detail
      let cameraScene='map'
      if(story==='onboarding' && effect)cameraScene='staging'
      if(['ports','proxy','config'].includes(story))cameraScene='edge'
      if(['hosts','templates'].includes(story))cameraScene='hosts'
      if(['notebook','service','deploy'].includes(story) || effect==='template')cameraScene='services'
      // On create, React commits the new host or service after the bridge event.
      cancelAnimationFrame(agentCamera)
      let attempts=0
      function focusResult(){
        if(agentView.current?.cameraScene===cameraScene)return
        const target=destination(flow,cameraScene)
        if(!target){if(++attempts<20)agentCamera=requestAnimationFrame(focusResult);return}
        agentView.current={cameraScene}
        void flow.setViewport(target,{duration:reduced()?0:450})
      }
      agentCamera=requestAnimationFrame(focusResult)
      setLogHost(null)
      setSettings(effect==='theme'?'general':null)
      openInitialActivity()
    }
    window.addEventListener('website-agent-view',showAgent)
    function interact(event) {
      if (!event.isTrusted) return
      parent.postMessage({type:'oria-agent-interrupt'},'*')
      stop()
      // Leave an open credential menu available to the reader.
      openedMenu = null
    }
    events.addEventListener('scene',enter)
    events.addEventListener('interrupt',stop)
    events.addEventListener('playback',playback)
    for (const name of ['pointerdown','keydown','wheel']) document.addEventListener(name,interact,{capture:true,passive:true})
    return ()=>{
      stop()
      ready.disconnect()
      cancelAnimationFrame(agentCamera)
      window.removeEventListener('website-agent-view',showAgent)
      events.removeEventListener('scene',enter)
      events.removeEventListener('interrupt',stop)
      events.removeEventListener('playback',playback)
      for (const name of ['pointerdown','keydown','wheel']) document.removeEventListener(name,interact,true)
    }
  },[flow,setLogHost,setSettings])
  return createPortal(<span ref={cursor} className="website-cursor" hidden aria-hidden="true">
    <span className="walkthrough-pointer"><MousePointer2 size={21}/></span>
  </span>,document.body)
}
