import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { sendGuideEvent, type GuideEvent } from './guide-analytics-event'

const route = '/entidades/[slug]'
const step = { step: 'table', stepPosition: 2 }
const stepParams = { guide_step: 'table', guide_step_position: 2 }

const cases: [Omit<GuideEvent, 'route'>, Record<string, string | number>][] = [
  [
    { action: 'view', launcher: '3d', invitation: 'shown' },
    { guide_launcher: '3d', guide_invitation: 'shown' },
  ],
  [
    { action: 'open', source: 'mascot', launcher: 'image' },
    { guide_source: 'mascot', guide_launcher: 'image' },
  ],
  [{ action: 'replay' }, {}],
  [
    { action: 'step', ...step, stepVia: 'skip' },
    { ...stepParams, guide_step_via: 'skip' },
  ],
  [
    { action: 'control', control: 'mute', ...step },
    { guide_control: 'mute', ...stepParams },
  ],
  [
    { action: 'complete', seconds: 0, sound: 'on' },
    { guide_seconds: 0, guide_sound: 'on' },
  ],
  [
    { action: 'close', reason: 'escape', ...step, seconds: 12, sound: 'off' },
    { guide_close_reason: 'escape', ...stepParams, guide_seconds: 12, guide_sound: 'off' },
  ],
  [{ action: 'dismiss' }, {}],
  [
    { action: 'next_link', linkUrl: '/lecaps', linkPosition: 1 },
    { link_url: '/lecaps', guide_link_position: 1 },
  ],
  [{ action: 'fallback', fallback: 'load' }, { guide_fallback: 'load' }],
]

describe('sendGuideEvent', () => {
  it.each(cases)('maps %o to GA4 parameters', (event, params) => {
    const gtag = vi.fn()
    sendGuideEvent(gtag, { ...event, route })
    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', `guide_${event.action}`, {
      event_category: 'guide',
      guide_route: route,
      ...params,
    })
  })

  it('matches the events and parameters listed in the docs', () => {
    const doc = readFileSync(new URL('../../docs/guide-analytics.md', import.meta.url), 'utf8')
    const table = doc.slice(doc.indexOf('## Events'), doc.indexOf('## Parameters'))
    const documented = Object.fromEntries(
      [...table.matchAll(/^\| `(guide_\w+)` +\|.*\|([^|]*)\|$/gm)].map(([, name, params]) => [
        name,
        [...params!.matchAll(/`(\w+)`/g)].map(([, param]) => param).sort(),
      ]),
    )
    const mapped = Object.fromEntries(
      cases.map(([event, params]) => [`guide_${event.action}`, Object.keys(params).sort()]),
    )
    expect(mapped).toEqual(documented)
  })

  it('swallows gtag failures', () => {
    const gtag = () => {
      throw new Error('blocked')
    }
    expect(() => sendGuideEvent(gtag, { action: 'replay', route })).not.toThrow()
  })
})
