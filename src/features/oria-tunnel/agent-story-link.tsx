'use client'
import {Play} from 'lucide-react'
import type {Locale} from '@/i18n/config'
import type {AgentStory} from './agent-stories'
import labels from './locales/v2.json'

export function openAgentStory(story:AgentStory) {
  window.dispatchEvent(new CustomEvent('oria-agent-story',{detail:story}))
  const section=document.getElementById('agent-workbench')
  section?.scrollIntoView({block:'start'})
  section?.focus({preventScroll:true})
}
export function AgentStoryLink({locale,story}:{locale:Locale;story:AgentStory}) {
  return <button type="button" className="agent-story-link" onClick={()=>openAgentStory(story)} aria-label={labels[locale].watch+' · '+labels[locale].stories[story]}><Play size={13} aria-hidden="true"/>{labels[locale].watch}</button>
}
