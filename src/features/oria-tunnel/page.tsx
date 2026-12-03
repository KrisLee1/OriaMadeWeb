import {ArrowDown} from 'lucide-react'
import type {CSSProperties} from 'react'
import {TunnelDownloadButton} from './download-button'
import {CardArt} from './card-art'
import {AgentHero,AgentWorkbench} from './agent-workbench'
import {tunnelRelease} from './release'
import words from './locales/v2.json'
import {Reveal} from '@/components/ui/reveal'
import {tunnelContent, type TunnelLocale} from './content'
import {WorkspaceTour} from './workspace-tour'
import {TunnelFileUpdate} from './file-update'
import {TunnelTerminalUpdate} from './terminal-update'
import {TunnelVncUpdate} from './vnc-update'

const trustScenes = ['trust', 'credentials', 'export']

export function TunnelPage({locale}: {locale: TunnelLocale}) {
  const c = tunnelContent[locale]
  const version = tunnelRelease.version.slice(1).replace(/\.0$/, '')
  return <main className="tunnel-main tunnel-product-page">
    <header className="ssh-product-hero" aria-labelledby="ssh-hero-title">
      <div className="ssh-hero-copy">
        <p className="ssh-hero-version"><img src="/products/oria-tunnel/logo.svg" width="31" height="31" alt=""/>OriaSSH {version}</p>
        <h1 id="ssh-hero-title">{words[locale].heroTitle}</h1>
        <p className="ssh-hero-intro">{words[locale].heroIntro}</p>
        <div className="ssh-hero-actions"><TunnelDownloadButton locale={locale}/>
          <a className="ssh-hero-explore" href="#agent">{words[locale].explore}<ArrowDown size={16}/></a>
        </div>
      </div>
      <div className="ssh-hero-visual"
        style={{'--hero-light':`url(/products/oria-ssh/hero/${locale}-light.webp)`,'--hero-dark':`url(/products/oria-ssh/hero/${locale}-dark.webp)`} as CSSProperties}><AgentHero locale={locale}/></div>
    </header>
    <section id="agent" tabIndex={-1} className="tunnel-section tunnel-agent-update" aria-labelledby="agent-title">
      <header className="tunnel-section-heading"><h2 id="agent-title">Agent CLI</h2><p>{words[locale].intro}</p></header>
    <AgentWorkbench locale={locale}/>
    </section>
    <section id="workspace" tabIndex={-1} className="tunnel-section tunnel-spotlight" aria-labelledby="workspace-title">
    <header className="tunnel-section-heading"><h2 id="workspace-title">{c.hero.map}</h2><p>{c.hero.title}</p></header>
    <Reveal><WorkspaceTour locale={locale}/></Reveal>
    </section>
    <TunnelTerminalUpdate locale={locale}/>
    <TunnelFileUpdate locale={locale}/>
    <TunnelVncUpdate locale={locale}/>

    <Reveal as="section" className="tunnel-section tunnel-security" aria-labelledby="security-title">
      <header className="tunnel-section-heading">
        <h2 id="security-title">{c.principles.eyebrow}</h2><p>{c.principles.description}</p>
      </header>
      <div className="tunnel-trust-grid">{c.principles.points.map((point, index) => {
        const scene = trustScenes[index]
        return <article className="tunnel-card" key={point.title}><CardArt scene={scene}/><div className="tunnel-card-copy"><h3>{point.title}</h3><p>{point.description}</p></div></article>
      })}</div>
    </Reveal>
  </main>
}
