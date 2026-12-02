// Rebuild the isolated website canvas from the exact desktop source revision.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync, symlinkSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url))
const source = resolve(process.argv[2] || '../OriaSSH')
const revision = '22d7fc20f4f74b5f09820955b819f51781cb6261'
const destination = resolve(here, '../../public/products/oria-ssh/workspace')
const stage = mkdtempSync(join(tmpdir(), 'oriassh-canvas-'))
const require = createRequire(join(source, 'package.json'))
async function upstream(name) {
  return import(pathToFileURL(require.resolve(name)).href)
}
try {
  const archive = execFileSync('git', ['-C', source, 'archive', revision, 'src', 'package.json', 'LICENSE', 'docs/licenses', 'src-tauri/icons/runtime-icon-light.png', 'src-tauri/icons/runtime-icon-dark.png'], {maxBuffer: 64 * 1024 * 1024})
  execFileSync('tar', ['-xf', '-', '-C', stage], {input: archive})
  symlinkSync(join(source, 'node_modules'), join(stage, 'node_modules'))
  for (const file of ['canvas.jsx', 'guide.jsx', 'guide.css', 'environment.js', 'memory.js', 'agent-fixture.js', 'agent-files.js', 'agent-terminal.js', 'vnc-fixture.js', 'panels.jsx']) cpSync(join(here, file), join(stage, file))
  for (const name of ['dunes','coast']) cpSync(resolve(here,'../../public/products/oria-tab/assets/wallpapers',name+'.svg'), join(stage,name+'.svg'))
  cpSync(resolve(here, '../../src/features/oria-tunnel/walkthrough-pointer.css'), join(stage, 'walkthrough-pointer.css'))
  // Limit Tailwind discovery to the original application, independent of the website cwd.
  const styles = join(stage, 'src/styles/globals.css')
  writeFileSync(styles, readFileSync(styles, 'utf8').replace('@import "tailwindcss";', '@import "tailwindcss" source("../");'))
  // The desktop file workspace normally loads the styles for its invisible routing handles.
  const fileStyles = readFileSync(join(stage, 'src/features/files/files.css'), 'utf8')
  const anchors = ['.file-transfer-port', '.host-card-file-anchor'].map(selector => {
    const start = fileStyles.indexOf(selector + ' {')
    if (start < 0) throw new Error('Desktop file routing styles changed')
    return fileStyles.slice(start, fileStyles.indexOf('}', start) + 1)
  })
  writeFileSync(join(stage, 'file-anchors.css'), anchors.join('\n'))
  // Mount the website guide beside the original canvas, sharing its live viewport.
  const app = join(stage, 'src/App.tsx')
  const appSource = readFileSync(app, 'utf8')
  const provider = '<ReactFlowProvider>'
  if (!appSource.includes(provider)) throw new Error('Desktop canvas entry changed')
  writeFileSync(app, 'import { WebsiteGuide } from "../guide";\n' +
    appSource.replace(provider, provider + '<WebsiteGuide setLogHost={setLogHost} setSettings={setSettings} />'))
  // Refresh the already-open native directory view after an isolated CLI mutation.
  const filePanel = join(stage,'src/features/files/file-workspace.tsx')
  const fileSource = readFileSync(filePanel,'utf8')
  const refreshAnchor = '  const current = snapshot.sessions.find'
  if (!fileSource.includes(refreshAnchor)) throw new Error('Desktop file session lifecycle changed')
  writeFileSync(filePanel,fileSource.replace(refreshAnchor,`  useEffect(() => {
    const refreshDirectory = () => setRefresh(n => n + 1);
    window.addEventListener("website-directory-changed",refreshDirectory);
    return () => window.removeEventListener("website-directory-changed",refreshDirectory);
  }, []);
` + refreshAnchor))
  const endpoint = join(stage, 'src/features/tunnels/endpoint-card.tsx')
  const endpointSource = readFileSync(endpoint, 'utf8')
  const cleanup = '  useEffect(() => cancelTimers, [cancelTimers]);'
  if (!endpointSource.includes(cleanup)) throw new Error('Desktop endpoint lifecycle changed')
  writeFileSync(endpoint, endpointSource.replace(cleanup, cleanup + `
  useEffect(() => {
    window.addEventListener("website-dismiss-endpoint", close);
    return () => window.removeEventListener("website-dismiss-endpoint", close);
  }, [close]);`))
  // Floating-point roundoff at the feather tip can put the last sample just below zero.
  // Clamp before the desktop renderer raises its strength to fractional powers.
  const sweep = join(stage, 'src/features/tunnels/connection-sweep.ts')
  const sweepSource = readFileSync(sweep, 'utf8')
  const strength = /const strength = powered\s+\? \(end - t\) \/ \(end - start\)\s+: \(t - start\) \/ \(end - start\);/
  if (!strength.test(sweepSource)) throw new Error('Desktop wire feather changed')
  writeFileSync(sweep, sweepSource.replace(strength, 'const strength = clip((powered ? end - t : t - start) / (end - start));'))
  writeFileSync(join(stage,'src/lib/highlighter.tsx'), 'export async function loadHighlighter() { return null }')
  const {build} = await upstream('vite')
  const {default: react} = await upstream('@vitejs/plugin-react')
  const {default: tailwind} = await import(pathToFileURL(join(source, 'node_modules/@tailwindcss/vite/dist/index.mjs')).href)
  await build({
    define:{'process.env.NODE_ENV':JSON.stringify('production')}, configFile: false, root: stage, publicDir: false, logLevel: 'warn',
    plugins: [react(), tailwind()],
    // Escape multiline template strings so PTY protocol whitespace survives text tooling.
    esbuild:{supported:{'template-literal':false}},
    resolve: {alias: [
      {find:'website-native-terminal', replacement:join(stage,'src/features/terminal/terminal-workspace.tsx')},
      {find: 'website-native-files', replacement:join(stage,'src/features/files/file-workspace.tsx')},
      {find: /^@tauri-apps\/api\/(core|event|window|webview)$/, replacement: join(stage, 'memory.js')},
      {find: /^(?:.*\/)?(?:terminal-workspace|file-workspace)$/, replacement: join(stage, 'panels.jsx')},
      {find: '@', replacement: join(stage, 'src')},
    ]},
    build: {
      outDir: join(stage, 'build'), target:'es2022', license:{fileName:'third-party.txt'},
      lib:{entry:join(stage,'canvas.jsx'),name:'OriaSSHPreview',formats:['iife'],fileName:()=>'canvas.js',cssFileName:'canvas'},
      rollupOptions:{output:{inlineDynamicImports:true}}, sourcemap:false,
    },
  })
  mkdirSync(destination, {recursive:true})
  for (const file of ['canvas.js','canvas.css','third-party.txt']) cpSync(join(stage,'build',file),join(destination,file))
  cpSync(join(stage,'LICENSE'),join(destination,'LICENSE.txt'))
  cpSync(join(stage,'src/assets/README.md'),join(destination,'asset-sources.md'))
  const assets = ['APACHE-2.0','BROWSER_LOGOS_MIT','DEVICON_MIT','DSH_MIT','FIREFOX_MPL_2_0','SIMPLE_ICONS_CC0-1.0']
  writeFileSync(join(destination,'asset-licenses.txt'), assets.map(name => name+'\n'+readFileSync(join(stage,'docs/licenses',name+'.txt'),'utf8')).join('\n'))
  cpSync(join(here,'index.html'),join(destination,'index.html'))
} finally {
  rmSync(stage, {recursive:true,force:true})
}
