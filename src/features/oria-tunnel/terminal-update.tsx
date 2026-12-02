'use client'

import {Reveal} from '@/components/ui/reveal'
import {FeatureTour} from './feature-tour'
import type {Locale} from '@/i18n/config'
import {terminalUpdateCopy} from './terminal-update-copy'
import {StandaloneTerminal} from './terminal-preview'

import {terminalScenes} from './native-terminal/walkthrough-steps'


import {v2DemoCopy} from './v2-demo-copy'
import labels from './locales/v2.json'

const scenes = ["shared", "split", ...terminalScenes] as const

export function TunnelTerminalUpdate({locale}: {locale: Locale}) {
  const copy = terminalUpdateCopy[locale]
  return <Reveal as="section" id="terminal" tabIndex={-1} aria-labelledby="terminal-title" className="tunnel-section tunnel-terminal-update">
    <header className="tunnel-section-heading">
      <h2 id="terminal-title">{copy.title}</h2>
      <p>{copy.intro} {copy.shells}</p>
    </header>
    <FeatureTour agent={{locale,stories:{shared:'shared',directory:'directory',multiline:'multiline'}}} features={[{title:labels[locale].shared,description:v2DemoCopy[locale].terminal},...copy.features]} scenes={scenes}>{index =>
      <figure className="terminal-showcase">
        <StandaloneTerminal locale={locale} scene={scenes[index]}/>
      </figure>
    }</FeatureTour>
    <p className="file-demo-disclosure">{copy.sample}</p>
  </Reveal>
}
