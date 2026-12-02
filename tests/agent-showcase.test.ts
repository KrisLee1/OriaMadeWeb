import assert from 'node:assert/strict'
import test from 'node:test'
import {agentGroups,agentStories,featuredStages,type FeaturedStory} from '../src/features/oria-tunnel/agent-stories'
import labels from '../src/features/oria-tunnel/locales/v2.json'
import {locales} from '../src/i18n/config'

test('each Agent scenario appears in one category and has a title in every site language', () => {
  const stories=Object.keys(agentStories).sort()
  assert.deepEqual(Object.values(agentGroups).flat().sort(), stories)
  for (const locale of locales) {
    assert.deepEqual(Object.keys(labels[locale].stories).sort(),stories)
    assert.ok(Object.values(labels[locale].stories).every(title=>title.trim().length>0))
  }
})

test('the featured setup and server tasks describe three stages aligned with their playable steps in every language', () => {
  assert.deepEqual(Object.keys(featuredStages).sort(), ['onboarding','templates','ports','theme','shared','project','deploy','notebook'].sort())
  for (const id of Object.keys(featuredStages) as FeaturedStory[]) {
    const starts=featuredStages[id]
    assert.equal(starts[0],0)
    assert.ok(starts[0]<starts[1] && starts[1]<starts[2] && starts[2]<agentStories[id].length)
    for (const locale of locales) {
      const task=labels[locale].featured[id]
      assert.ok(task.title && task.outcome)
      assert.equal(task.stages.length,starts.length)
      assert.ok(task.stages.every(label=>label.trim()))
    }
  }
})

test('every v2.0 CLI help topic appears in a playable scenario', () => {
  const steps=Object.values(agentStories).flat()
  const topics=new Set(steps.map(step=>step.command.split(' ')[0]))
  assert.deepEqual([...topics].sort(),'canvas capabilities config exec file forward help host icon operation pair service task terminal theme transfer'.split(' '))
  for(const story of Object.values(agentStories)) {
    assert.ok(story.some(step=>step.effect))
    assert.ok(story.every(step=>step.result.trim().length>0))
  }
})

test('terminal drafts include their stdin and precede execution or handoff', () => {
  for (const name of ['shared','directory','multiline'] as const) {
    const steps=agentStories[name]
    const attach=steps.findIndex(s=>s.command==='terminal attach ssh')
    const send=steps.findIndex(s=>s.command==='terminal send ssh --stdin')
    assert.ok(attach>=0 && send>attach)
    assert.equal(steps[send].stdin,name==='multiline'?'pwd\nls':'cd logs')
    assert.equal(steps.at(-1)?.command,name==='shared'?'terminal status ssh':'terminal execute ssh')
  }
})

test('project approval, overwrite and build history survive successive CLI calls', async t => {
  const {agentCommand,agentStep,completeStep}=await import('../scripts/oria-ssh-demo/agent-fixture.js')
  const originalParent=Object.getOwnPropertyDescriptor(globalThis,'parent')
  Object.defineProperty(globalThis,'parent',{value:{postMessage(){}},configurable:true})
  t.after(()=>{if(originalParent)Object.defineProperty(globalThis,'parent',originalParent);else Reflect.deleteProperty(globalThis,'parent')})
  const emit=async()=>{}
  const snapshot=()=>agentCommand('agent_snapshot',{},emit)
  const advance=(index:number)=>agentStep('project',agentStories.project[index],emit)
  advance(0)
  assert.equal((await snapshot()).tasks.length,0)
  await agentCommand('agent_decide',{id:'review-project',decision:'once'},emit)
  advance(1)
  assert.equal((await snapshot()).tasks[0].id,'sample-project')
  advance(2)
  assert.deepEqual((await snapshot()).tasks[0].files,[])
  completeStep(emit)
  assert.equal((await snapshot()).configActivity.ended.outcome,'failed')
  advance(3)
  advance(4)
  const review=(await snapshot()).pending[0]
  assert.match(review.overwrite.version,/^[a-f0-9]{64}$/)
  await agentCommand('agent_task_control',{control:{action:'resolve',request:'review-write',allow:true}},emit)
  completeStep(emit)
  for(const i of [5,6]){advance(i);completeStep(emit)}
  advance(7)
  const {tasks}=await snapshot()
  assert.equal(tasks[0].current,null)
  assert.deepEqual(tasks[0].files,['/home/demo/workspace/package.json'])
  assert.deepEqual(tasks[0].recent.map((entry:{detail:{action:string}})=>entry.detail.action),['test','build','write'])
})

test('setup demos create the advertised configuration before inspecting or using it', () => {
  const [preview,apply,start,status,stop]=agentStories.ports
  assert.equal(preview.command,'config preview --file -')
  assert.deepEqual(JSON.parse(preview.stdin!),{
    hostId:'edge',forward:{kind:'R',name:'Webhook',bindAddress:'127.0.0.1',bindPort:18080,targetHost:'127.0.0.1',targetPort:8080,serviceProtocol:'http'},
  })
  assert.deepEqual([apply.command,start.command,status.command,stop.command],[
    'config apply --plan webhook-plan','forward start webhook','forward status webhook','forward stop webhook',
  ])
  assert.match(agentStories.templates[2].command,/--host lab --port 8888/)
  assert.equal(agentStories.templates.at(-1)?.effect,'template')
  assert.deepEqual(agentStories.onboarding.map(s=>s.command),['host add staging','host request','host test staging'])
  assert.equal(agentStories.theme[2].palette['color.primary'],'#80c9d5')
  assert.equal(agentStories.theme[3].command,'theme use harbor')
})
