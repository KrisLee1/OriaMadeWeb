// Commands follow OriaSSH's agent_cli_commands.rs. Output is selected example data from the page fixture.
export const harborPalette = {'color.bg':'#142533','color.surface':'#1d3445','color.primary':'#80c9d5'} as const
export type AgentStep = {command:string; result:string; effect?:string; stdin?:string; palette?:typeof harborPalette}
const step=(command:string,result:string,effect?:string,stdin?:string):AgentStep=>({command,result,effect,stdin})
const initialPackageVersion='277be090119eb3cbcc85aae85606e30af2645a58dea0f12b34aa9cf9ef0e9691'
const changedPackageVersion='d71323b51712aedd406ed014fd47801d6dc77bd3ed1ee26f6b1103d7914875ea'
const configVersion='7d7058689a54e82594a1da738f3a424d708ea2c2d96e64d4f546945b92eaea67'
export const agentStories = {
  notebook:[
    step('service list','JupyterLab · web · home-lab:8888'),
    step('forward start web','127.0.0.1:18888 → home-lab:8888','listen'),
    step('forward status web','web · listening'),
    step('service open web --via web','http://127.0.0.1:18888','open'),
  ],
  hosts:[
    step('host list','lab · home-lab\nedge · edge-node'),
    step('host logins lab','primary:lab · demo\nlab-analyst · analyst'),
    step('host use-login lab lab-analyst','analyst@lab.example.com:22','login'),
    step('host test lab --login lab-analyst','analyst@lab.example.com:22 · ✓'),
  ],
  canvas:[
    step('canvas list','local · lab · edge'),
    step('canvas move edge 42 145','edge · (42, 145)','move'),
    step('canvas port set lab web host left 0.65','web · host · left · 65%','port'),
  ],
  config:[
    step('config list','home-lab · edge-node'),
    step('config preview --file host-style.json','planId · style-demo\nedge-node → staging · #bd7847'),
    step('config apply --plan style-demo','staging · #bd7847','style'),
  ],
  service:[
    step('service list','web · JupyterLab'),
    step('service run web --host lab --action status','JupyterLab · status','serviceStatus'),
    step('service connect web --via web','127.0.0.1:18888 → home-lab:8888','listen'),
  ],
  templates:[
    step('service template list','JupyterLab · jupyter'),
    step('service template show jupyter','jupyter · start / stop / status'),
    step('service template draft jupyter --host lab --port 8888 > jupyter.json','jupyter.json'),
    step('config preview --file jupyter.json','planId · template-demo\nhome-lab · JupyterLab · 8888'),
    step('config apply --plan template-demo','JupyterLab · start / stop / status','template'),
  ],
  ports:[
    step('config preview --file -','planId · webhook-plan\nedge-node:18080 → 127.0.0.1:8080',undefined,
      JSON.stringify({hostId:'edge',forward:{kind:'R',name:'Webhook',bindAddress:'127.0.0.1',bindPort:18080,targetHost:'127.0.0.1',targetPort:8080,serviceProtocol:'http'}},null,2)),
    step('config apply --plan webhook-plan','forwardId · webhook','createReverse'),
    step('forward start webhook','edge-node:18080 → 127.0.0.1:8080','reverse'),
    step('forward status webhook','18080 · listening'),
    step('forward stop webhook','18080 · stopped','stopReverse'),
  ],
  proxy:[
    step('forward status proxy','SOCKS5 · 127.0.0.1:1080'),
    step('forward open-browser proxy --browser chrome','Chrome · SOCKS5 · 127.0.0.1:1080','proxy'),
    step('forward stop proxy','127.0.0.1:1080 · stopped','stopProxy'),
  ],
  shared:[
    step('terminal sessions','ssh · demo@lab.example.com:22'),
    step('terminal history --session ssh --list --limit 1','block-1 · cd log'),
    step('terminal history --session ssh --record block-1','cd log\ncd: no such file or directory: log'),
    step('terminal attach ssh','demo@lab.example.com:22','attached'),
    step('terminal send ssh --stdin','cd logs','draft','cd logs'),
    step('terminal status ssh','ssh · Codex','handoff'),
  ],
  directory:[
    step('terminal sessions','ssh · demo@lab.example.com:22'),
    step('terminal attach ssh','demo@lab.example.com:22','attached'),
    step('terminal send ssh --stdin','cd logs','draft','cd logs'),
    step('terminal execute ssh','/home/demo/workspace/logs','cd'),
  ],
  multiline:[
    step('terminal sessions','ssh · demo@lab.example.com:22'),
    step('terminal attach ssh','demo@lab.example.com:22','attached'),
    step('terminal send ssh --stdin','pwd\nls','multiDraft','pwd\nls'),
    step('terminal execute ssh','/home/demo/workspace\nassets  config.json  logs  README.md  src','multiRun'),
  ],
  project:[
    step('task open lab /home/demo/workspace --name JupyterLab --actions read,write,build,test --tool npm --minutes 30','sample-project · /home/demo/workspace · npm · 30 min','review'),
    step('task read sample-project /home/demo/workspace/package.json','package.json · '+initialPackageVersion),
    step('task write sample-project /home/demo/workspace/package.json --file package.json --version '+initialPackageVersion,'version_conflict','versionConflict'),
    step('task read sample-project /home/demo/workspace/package.json','package.json · '+changedPackageVersion),
    step('task write sample-project /home/demo/workspace/package.json --file package.json --version '+changedPackageVersion,'package.json · 84 B','editProject'),
    step('task run sample-project build','npm run build · /home/demo/workspace','build'),
    step('task run sample-project test','npm test · /home/demo/workspace','test'),
    step('task status sample-project','JupyterLab · npm test','taskActivity'),
  ],
  exec:[
    step('capabilities lab','demo@lab.example.com:22'),
    step('exec lab -- uname -s','Linux','query'),
    step('exec local -- uname -s','Darwin','localQuery'),
  ],
  files:[
    step('file list lab /srv/demo','src/   assets/   README.md   config.json'),
    step('file read lab /srv/demo/config.json','{"port":3000}','readFile'),
    step('file write lab /srv/demo/config.json --file config.json','file_exists · '+configVersion,'fileExists'),
    step('file write lab /srv/demo/config.json --file config.json --overwrite '+configVersion,'{"port":8888}','writeFile'),
  ],
  folders:[
    step('file list lab /srv/demo','src/   assets/   README.md   config.json'),
    step('file mkdir lab /srv/demo/build','/srv/demo/build','mkdir'),
    step('file rename lab /srv/demo/build release','/srv/demo/release','rename'),
  ],
  delete:[
    step('task open lab /srv/demo --actions read,write','files-demo · /srv/demo','fileReview'),
    step('task delete files-demo /srv/demo/config.json','/srv/demo/config.json','deleteReview'),
    step('task files files-demo /srv/demo','assets/   src/   README.md','deleted'),
  ],
  transfer:[
    step('transfer upload lab /Users/demo/build /srv/releases','upload-demo · build → home-lab:/srv/releases','upload'),
    step('transfer pause upload-demo','build · 36%','pauseTransfer'),
    step('transfer resume upload-demo','build · 72%','resumeTransfer'),
    step('transfer download lab /srv/demo/README.md /Users/demo/export','download-demo · README.md → /Users/demo/export','download'),
  ],
  deploy:[
    step('transfer upload lab /Users/demo/notebooks /srv/demo','upload-demo · notebooks → home-lab:/srv/demo','upload'),
    step('operation wait upload-demo','/srv/demo/notebooks · 100%','uploaded'),
    step('service run web --host lab --action start','JupyterLab · start','serviceStart'),
    step('service run web --host lab --action status','JupyterLab · status','serviceStatus'),
  ],
  relay:[
    step('host list','lab · home-lab\nedge · edge-node'),
    step('transfer between lab /srv/releases/build edge /srv/previews','relay-demo · home-lab → edge-node','relay'),
    step('operation status relay-demo','/srv/previews/build · 72%','relayProgress'),
  ],
  theme:[
    step('theme template > harbor.json','harbor.json'),
    step('theme tokens color.primary','color.primary'),
    {...step('theme create --name Harbor --file harbor.json','Harbor · harbor','createTheme'),palette:harborPalette},
    step('theme use harbor','Harbor','theme'),
  ],
  vnc:[
    step('forward status vnc','127.0.0.1:15900 → home-lab:5900'),
    step('service open desktop --via vnc','TigerVNC · home-lab','vnc'),
    step('forward status edge-vnc','127.0.0.1:15901 → edge-node:5900'),
    step('service open edge-desktop --via edge-vnc','TigerVNC · edge-node','vncEdge'),
  ],
  onboarding:[
    step('host add staging','hostId · staging','addHost'),
    step('host request','staging · demo@stage.example.com','hostReview'),
    step('host test staging','demo@stage.example.com:22 · ✓'),
  ],
  access:[
    step('help','host · service · terminal · task · file · transfer · theme'),
    step('pair --name Codex','Codex','pair'),
    step('icon set --file codex.svg','Codex · codex.svg','avatar'),
    step('capabilities lab --login primary:lab','demo@lab.example.com:22','settings'),
  ],
} as const satisfies Record<string,AgentStep[]>
export type AgentStory = keyof typeof agentStories
export const agentGroups = {
  workspace:['notebook','hosts','canvas','config','service','templates','ports','proxy','theme','onboarding','access'],
  terminal:['shared','directory','multiline','exec'],
  project:['project','deploy','delete'],
  files:['transfer','relay','files','folders'],
  vnc:['vnc'],
} satisfies Record<string,AgentStory[]>

// Each stage starts at the CLI step that first performs that part of the task.
export const featuredStages = {
  onboarding: [0, 1, 2],
  templates: [0, 2, 4],
  ports: [0, 1, 2],
  theme: [0, 2, 3],
  shared: [0, 1, 4],
  project: [0, 1, 5],
  deploy: [0, 2, 3],
  notebook: [0, 1, 3],
} as const satisfies Partial<Record<AgentStory, readonly number[]>>
export type FeaturedStory = keyof typeof featuredStages
export function isFeaturedStory(id: AgentStory): id is FeaturedStory {
  return Object.hasOwn(featuredStages, id)
}
