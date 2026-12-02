// In-memory inputs for the original 2.0 Agent activity, review and settings components.
const endpoint = {name:'home-lab', address:'lab.example.com', port:22, user:'demo'}
const root = '/home/demo/workspace'
let sequenceActive = false
let canvasAction
let commandOutcome
const spec = {name:'JupyterLab', roots:[root], minutes:30, tool:'npm', read:true, write:true, build:true, test:true}
function account(id,user) {
  return {id,user,mode:'ask',transit:false,canDelegateTerminal:true,modes:{},effectiveModes:{},sources:{},fixedCommands:[],serviceActions:{},directories:[]}
}
const agent = {
  id:'codex', name:'Codex', softwarePreset:'prompt', sshPreset:'prompt', localPreset:null,
  localAccess:'ask', effectiveHostDefault:'ask', unifiedSsh:false, permissionPreview:'demo',
  sshDefaults:{}, effectiveGeneral:{}, effectiveSsh:{}, effectiveLocal:{}, generalModes:{}, localModes:{},
  createOverride:null, inventoryModes:{}, hosts:{}, hostPresets:{}, visibility:{}, localDirectories:[], localFixedCommands:[], exposedForwards:[],
  accountPolicies:{lab:{configured:true,defaultLogin:'primary:lab',accounts:[account('primary:lab','demo'),account('lab-analyst','analyst')],services:[]},
    edge:{configured:true,defaultLogin:'primary:edge',accounts:[account('primary:edge','demo')],services:[]}},
}
// Capability names and preset defaults match the v2 desktop access view.
const softwareCaps = 'create host service forward delete servicecommands canvas localcanvas themeread themecreate themeedit themedelete themeswitch'.split(' ')
const localCaps = 'query exec execrisk terminalopen terminalattach terminalread terminalsend terminalexecute terminalclose fileread filewrite filedelete'.split(' ')
const sshCaps = [...localCaps, ...'runservice develop upload download runlocal runremote rundynamic openservice openproxybrowser'.split(' ')]
const readCaps = new Set(['fileread','terminalread','query','exec','themeread'])
const reviewCaps = new Set(['delete','themedelete','filedelete','execrisk','terminalexecute','terminalattach','runremote','servicecommands'])
function presetModes(caps, preset, overrides) {
  return Object.fromEntries(caps.map(cap => {
    let mode = 'allow'
    if (preset === 'prompt' || (preset === 'highRisk' && reviewCaps.has(cap))) mode = 'ask'
    if (preset === 'readOnly' && !readCaps.has(cap)) mode = 'deny'
    return [cap, overrides[cap] ?? mode]
  }))
}
function accessSnapshot() {
  const snapshot = structuredClone(state)
  for (const identity of snapshot.agents) {
    identity.effectiveGeneral = presetModes(softwareCaps,identity.softwarePreset,identity.generalModes)
    identity.sshDefaults = presetModes(sshCaps,identity.sshPreset,identity.generalModes)
    identity.effectiveLocal = presetModes(localCaps,identity.localPreset ?? 'highRisk',identity.localModes)
    for (const [host,policy] of Object.entries(identity.accountPolicies)) {
      const scoped = !identity.unifiedSsh
      const preset = scoped && identity.hostPresets[host]
      const defaults = preset ? presetModes(sshCaps,preset,{}) : identity.sshDefaults
      identity.effectiveSsh[host] = {...defaults,...(scoped && identity.hosts[host])}
      identity.visibility[host] ??= {mode:identity.effectiveHostDefault,explicit:false}
      for (const account of policy.accounts) {
        account.effectiveModes = {...identity.effectiveSsh[host],...(scoped && account.modes)}
        for (const cap of sshCaps) account.sources[cap] = scoped && account.modes[cap] ? 'account' : scoped && (preset || identity.hosts[host]?.[cap]) ? 'host' : 'default'
      }
    }
  }
  return snapshot
}
const state = {
  available:true,enabled:true,cliLink:'ready',startCommand:'oriassh help',revision:1,settingsRevision:1,
  agents:[agent],sshHostIds:['lab','edge'],pending:[],tasks:[],running:[],projectLogs:[],
  configActivity:{revision:1,items:{}},
}
const activity = {id:'sample-project',owner:'codex',agent:'Codex',host:'lab',endpoint,spec,control:'active',
  remainingSeconds:1500,files:[],current:{action:'test',path:root},currentAge:4,recent:[]}
state.tasks.push(structuredClone(activity))
function notify(emit) {
  state.revision++
  state.settingsRevision++
  return emit('agent://changed', {})
}
export function projectReview(show, emit) {
  if(sequenceActive)return
  state.pending = show && state.enabled && state.agents.length ? [{
    id:'review-project',name:'Codex',owner:'codex',kind:'hosts',risk:'attention',fixedHosts:true,
    project:{host:'lab',spec},candidates:[{...endpoint,id:'lab',selectedLogin:'primary:lab',
      accountChoices:agent.accountPolicies.lab.accounts}],
  }] : []
  if (state.pending.length) state.tasks = []
  void notify(emit)
}
// Feed the native Agent activity store and native canvas command consumer in the isolation frame.
export function agentStep(story, step, emit) {
  if(!sequenceActive){
    state.tasks=[]
    if(story==='access')state.agents=[]
    // Existing sample hosts and accounts have already been granted for these sessions.
    agent.softwarePreset='highRisk'
    agent.sshPreset='highRisk'
    for(const host of ['lab','edge']){
      agent.visibility[host]={mode:'allow',explicit:true}
      const policy=agent.accountPolicies[host]
      for(const identity of policy.accounts)identity.mode='allow'
    }
    if(['shared','directory','multiline'].includes(story))agent.hosts.lab={terminalattach:'allow',terminalexecute:'allow'}
    if(story==='ports')agent.hosts.edge={runremote:'allow'}
    if(story==='templates')agent.generalModes.servicecommands='allow'
    if(['files','folders','transfer','deploy','relay'].includes(story)){
      agent.accountPolicies.lab.accounts[0].directories=['/srv/demo','/srv/releases']
      agent.accountPolicies.edge.accounts[0].directories=['/srv/previews']
      agent.localDirectories=story==='deploy'?['/Users/demo/notebooks']:['/Users/demo/build','/Users/demo/export']
    }
  }
  sequenceActive=true
  state.pending=[]
  state.canvasQueue=[]
  const order=state.revision+1
  state.configActivity={revision:order,items:{}}
  if(!step){void notify(emit);return}
  const effect=step.effect
  commandOutcome=['versionConflict','fileExists'].includes(effect)?'failed':'completed'
  const [group,sub,third]=step.command.split(' ')
  const verb=['pair','capabilities','help'].includes(group)?group:group==='exec'?(sub==='local'?'exec local':'exec'):group+' '+sub+
    (['canvas port','canvas local','service template'].includes(group+' '+sub)?' '+third:'')
  const kind=group==='forward'?'forward':group==='service'&&['open','run','connect'].includes(sub)?'service':null
  const host=group==='exec'||group==='capabilities'?sub:group==='host'&&['test','use-login','logins'].includes(sub)?third:null
  const target=kind&&third?{kind,id:third}:host&&host!=='local'?{kind:'host',id:host}:null
  const call={id:'cli-example',owner:'codex',name:state.agents.length?'Codex':'OriaSSH CLI',order,phase:'running',age:0,verb,activityTarget:target}
  if(group==='exec')call.detail={argv:step.command.split(' -- ')[1].split(' ')}
  state.configActivity.items[call.id]=call
  void emit('agent://config-activity',state.configActivity)
  if(effect==='avatar') agent.icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#235762"/><path d="m6 10 7 6-7 6m11 0h9" fill="none" stroke="white" stroke-width="3"/></svg>'
  if(effect==='review'||effect==='fileReview') {
    const requested=effect==='fileReview'?{name:'demo',roots:['/srv/demo'],minutes:30,tool:'auto',read:true,write:true,build:false,test:false}:spec
    state.pending=[{id:'review-project',owner:'codex',name:'Codex',kind:'hosts',fixedHosts:true,risk:'attention',
      project:{host:'lab',spec:requested},candidates:[{...endpoint,id:'lab',selectedLogin:agent.accountPolicies.lab.defaultLogin,accountChoices:agent.accountPolicies.lab.accounts}]}]
  } else if(effect==='editProject'){
    state.pending=[{id:'review-write',owner:'codex',name:'Codex',kind:'task',taskId:'sample-project',taskName:'JupyterLab',target:endpoint,risk:'danger',
      overwrite:{path:root+'/package.json',version:step.command.split(' --version ')[1],bytes:84}}]
  } else if(effect==='hostReview'){
    state.pending=[{id:'review-host',owner:'codex',name:'Codex',kind:'hosts',risk:'attention',readScope:'hosts',
      candidates:[{id:'staging',name:'staging',address:'stage.example.com',port:22,user:'demo',selectedLogin:'primary:staging',accountChoices:[account('primary:staging','demo')]}]}]
  } else if(effect==='test'||effect==='build'){
    const task=state.tasks.find(t=>t.id===third && t.control==='active')
    if(task){task.current={action:effect,path:task.spec.roots[0]};task.currentAge=0;task.runner='npm'}
  } else if(effect==='addHost' && !agent.accountPolicies.staging){
    state.sshHostIds.push('staging')
    agent.accountPolicies.staging={configured:true,defaultLogin:'primary:staging',accounts:[account('primary:staging','demo')],services:[]}
  } else if(effect==='deleteReview'){
    state.pending=[{id:'review-delete',kind:'task',owner:'codex',name:'Codex',risk:'danger',taskId:'files-demo',taskName:'demo',
      target:endpoint,paths:['/srv/demo/config.json']}]
  } else if(effect==='pair'){
    state.pending=[{id:'pair-demo',owner:'codex',kind:'pair',name:'Codex',risk:'attention',code:'482916'}]
  } else if(effect==='move'||effect==='port'){
    canvasAction=effect==='move'?{action:'move',host:'edge',x:42,y:145}:{action:'setport',host:'lab',rule:'web',end:'host',placement:{side:'left',offset:.65}}
    state.canvasQueue=['sample-layout-'+order]
  }
  void notify(emit)
}
export function syncTransferActivity(tasks,emit) {
  // The desktop shows queue progress even after the submitting CLI has returned.
  state.running=tasks.filter(task=>['transferring','paused'].includes(task.phase)).reverse().map(task=>{
    const relay=task.direction==='relay', download=task.direction==='download'
    const host=relay?{...endpoint,name:'edge-node',address:'edge.example.com'}:endpoint
    const resource=relay?{sourceRoute:[endpoint],source:task.sources[0],destination:task.destination}:
      {local:download?task.destination:task.sources[0],remote:download?task.sources[0]:task.destination}
    return {id:task.id,owner:'codex',name:'Codex',age:0,bytes:task.bytes,total:task.total,
      phase:task.phase==='paused'?'waiting_for_transfer':'running',transferPhase:task.phase==='paused'?'paused':undefined,
      activityTarget:{kind:'host',id:task.hostId},summary:{changes:{},target:host,sharedHosts:[],affected:null,
        runtime:{cap:download?'download':'upload',route:[host],resource}}}
  })
  void notify(emit)
}
export function completeStep(emit,outcome=commandOutcome) {
  const last=Object.values(state.configActivity.items)[0]
  if(!last)return
  for(const task of state.tasks){
    if(!task.current)continue
    task.recent.unshift({id:'op-'+last.order,detail:task.current,status:outcome,exitCode:0})
    task.current=null
  }
  state.configActivity={revision:state.revision+1,items:{},ended:{...last,outcome}}
  void emit('agent://config-activity',state.configActivity)
  void notify(emit)
}
function finishDecision(allow) {
  if(sequenceActive)parent.postMessage({type:'oria-agent-decision',decision:allow?'allow':'deny'},'*')
}
function edit(e) {
  const policy = agent.accountPolicies[e.host]
  const login = policy?.accounts.find(a=>a.id===e.login)
  const assign = (map,key,value) => { if (value == null) delete map[key]; else map[key]=value }
  switch(e.op) {
    case 'enable': state.enabled=e.enabled; if (!e.enabled) {state.tasks=[];state.pending=[]} break
    case 'revoke': state.agents=[];state.tasks=[];state.pending=[];break
    case 'workspaceDirectoryAs':
      login.directories=e.route?[...new Set([...login.directories,e.path])]:login.directories.filter(p=>p!==e.path);break
    case 'localDirectories':
      agent.localDirectories=e.add?[...new Set([...agent.localDirectories,...e.paths])]:agent.localDirectories.filter(p=>!e.paths.includes(p));break
    case 'accountPolicy': if(e.makeDefault)policy.defaultLogin=e.login;for (const key of ['mode','transit','canDelegateTerminal']) if (key in e) login[key]=e[key];break
    case 'hostVisibility': for (const id of e.ids) agent.visibility[id]={mode:e.mode??agent.effectiveHostDefault,explicit:e.mode!=null};break
    case 'softwarePreset': agent.softwarePreset=e.preset;break
    case 'localPreset': agent.localPreset=e.preset;break
    case 'hostPreset': assign(agent.hostPresets,e.host,e.preset);break
    case 'sshPreset': agent.sshPreset=e.preset;break
    case 'policyPresets':
      if(e.ssh)agent.sshPreset=e.ssh
      if(e.futureAccess)agent.effectiveHostDefault=e.futureAccess
      if(e.trustAccounts)for(const policy of Object.values(agent.accountPolicies))for(const account of policy.accounts)account.mode='allow'
      break
    case 'clearSshOverrides':
      agent.hostPresets={};agent.hosts={}
      for(const policy of Object.values(agent.accountPolicies))for(const account of policy.accounts){account.modes={};account.serviceActions={}}
      break
    case 'serviceAction': assign(login.serviceActions[e.service]??={},e.action,e.mode);break
    case 'hostDefault': agent.effectiveHostDefault=e.mode;break
    case 'sshPolicyScope': agent.unifiedSsh=e.unified;break
    case 'localAccess': agent.localAccess=e.mode;break
    case 'inventoryMode': assign(agent.inventoryModes,e.inventory,e.mode);break
    case 'localPermission': assign(agent.localModes,e.cap,e.mode);assign(agent.effectiveLocal,e.cap,e.mode);break
    case 'accountPermission': assign(login.modes,e.cap,e.mode);assign(login.effectiveModes,e.cap,e.mode);break
    case 'permission': case 'group': {
      const changes=e.caps??[e.cap]
      const mode=e.op==='group'?(e.enabled?'ask':'deny'):e.mode
      const explicit=e.host?(agent.hosts[e.host]??={}):agent.generalModes
      for (const cap of changes) {
        assign(explicit,cap,mode)
        if (cap==='create') agent.createOverride=mode
        if (e.host) assign(agent.effectiveSsh[e.host]??={},cap,mode)
        else {assign(agent.effectiveGeneral,cap,mode);assign(agent.sshDefaults,cap,mode)}
      }
      break
    }
    case 'fixedCommand': case 'localFixedCommand': {
      const rules=login?login.fixedCommands:agent.localFixedCommands
      const next=rules.filter(rule=>JSON.stringify(rule.argv)!==JSON.stringify(e.argv))
      if(e.add) next.push({argv:e.argv})
      if(login) login.fixedCommands=next
      else agent.localFixedCommands=next
      break
    }
    default: throw new Error(document.querySelector('#root').dataset.notice)
  }
}
let folderSession
export async function agentCommand(command,args,emit) {
  switch(command) {
    case 'agent_snapshot': return accessSnapshot()
    case 'agent_canvas_claim': return canvasAction
    case 'agent_desktop_finish': state.canvasQueue=[];return notify(emit)
    case 'agent_decide': {
      const pending=state.pending.find(r=>r.id===args.id)
      if (!pending) return
      state.pending=state.pending.filter(r=>r!==pending)
      if(args.decision!=='deny' && pending.kind==='pair')state.agents=[agent]
      if(args.decision!=='deny' && pending.project) {
        const login=agent.accountPolicies.lab.accounts.find(a=>a.id===(args.selectedAccounts?.lab??'primary:lab'))
        if(args.decision==='always'){
          login.directories=[...new Set([...login.directories,...pending.project.spec.roots])]
          agent.accountPolicies.lab.defaultLogin=login.id
        }
        state.tasks=[{...structuredClone(activity),id:pending.project.spec.name==='JupyterLab'?'sample-project':'files-demo',
          endpoint:{...endpoint,user:login.user},spec:pending.project.spec,current:null}]
      } else if(args.decision!=='deny' && pending.id==='review-host'){
        for(const host of args.selected??[])agent.visibility[host]={mode:'allow',explicit:true}
      }
      if(args.decision==='deny')completeStep(emit,'denied')
      finishDecision(args.decision!=='deny')
      return notify(emit)
    }
    case 'agent_task_control': {
      const {action,id,ids}=args.control
      if(action==='resolve'){
        const request=state.pending.find(item=>item.id===args.control.request)
        if(!request)return
        state.pending=state.pending.filter(item=>item!==request)
        if(args.control.allow){
          const task=state.tasks.find(t=>t.id===request.taskId)
          if(task && request.overwrite){task.current={action:'write',path:request.overwrite.path};task.files.push(request.overwrite.path)}
          if(task && request.paths){task.current={action:'delete',path:request.paths[0]};window.dispatchEvent(new CustomEvent('website-file-deleted',{detail:request.paths}))}
        } else completeStep(emit,'denied')
        finishDecision(args.control.allow)
      } else if (action==='clearHistory') state.tasks=state.tasks.filter(task=>!ids.includes(task.id))
      else {
        const task=state.tasks.find(item=>item.id===id)
        if(task){task.current=null;task.control=action==='takeover'?'taken_over':'revoked'}
      }
      return notify(emit)
    }
    case 'agent_edit': edit(args.edit);return notify(emit)
    case 'file_pick': return ['/Users/demo/workspace']
    case 'file_connect':
      folderSession={id:'folder-picker:demo',hostId:args.request.hostId,phase:'connected',routeKey:'demo-route',route:['demo-route']}
      return folderSession.id
    case 'file_snapshot': return {revision:state.revision,sessions:folderSession?[folderSession]:[],tasks:[],warning:null}
    case 'file_disconnect': folderSession=undefined;return
    case 'file_list': {
      const path=args.path||'/home/demo'
      const children={'/':['home'],'/home':['demo'],'/home/demo':['workspace','notebooks'],[root]:['src','tests']}
      return {id:path,path,parent:path.slice(0,path.lastIndexOf('/'))||'/',entries:(children[path]??[]).map(name=>({id:path+'/'+name,name,kind:'directory',size:0,modified:0,permissions:null}))}
    }
    default: throw new Error(document.querySelector('#root').dataset.notice)
  }
}
