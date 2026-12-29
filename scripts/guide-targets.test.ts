import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { guideRevealBindings, revealGuideTarget } from '../app/lib/guide/markers'
import { loadAllGuides } from '../app/lib/guide/registry'
import plazosFijos from '../app/lib/guides/plazos-fijos'
import {
  findGuidePage,
  collectGuideMarkers,
  collectPageMarkers,
  missingGuideTargets,
} from './guide-targets'

const appDir = fileURLToPath(new URL('../app', import.meta.url))

const allGuides = await loadAllGuides()

describe('guide targets', () => {
  it.each(allGuides)('$route declares every highlight and live note', (guide) => {
    expect(missingGuideTargets(appDir, guide)).toEqual([])
  })

  it('resolves the home route to the accounts page', () => {
    expect(findGuidePage(join(appDir, 'pages'), '/')).toBe(
      join(appDir, 'pages/cuentas-billeteras/index.vue'),
    )
  })

  it('finds the markers of /plazos-fijos', () => {
    const markers = collectPageMarkers(appDir, '/plazos-fijos')!
    expect([...markers.targets].sort()).toEqual(['rates-table', 'simulator', 'tna-30'])
    expect([...markers.notes]).toEqual(['max-tna-30'])
  })

  it('reports targets the page does not declare', () => {
    const guide = {
      ...plazosFijos,
      steps: [
        { id: 'a', anim: 'talk' as const, text: 'x', highlight: 'nope', liveNote: 'rates-table' },
      ],
    }
    expect(missingGuideTargets(appDir, guide)).toEqual([
      'a: highlight nope',
      'a: liveNote rates-table',
    ])
    expect(missingGuideTargets(appDir, { ...guide, route: '/does-not-exist' })).toEqual([
      'page /does-not-exist',
    ])
  })

  it('reads static, bound and mapped markers', () => {
    const markers = collectGuideMarkers(`
      <div data-guide="one" :data-guide-note="ok ? 'note' : undefined" data-guide-value="v" />
      <Table :guide-columns="{ '30': 'two' }" />
      h('td', { 'data-guide': 'three' })
    `)
    expect([...markers.targets].sort()).toEqual(['one', 'three', 'two'])
    expect([...markers.notes]).toEqual(['note'])
  })
})

describe('guide reveal markers', () => {
  it('binds the scope and reveal attributes with their events', () => {
    const handlers = { reveal: () => {}, conceal: () => {} }
    expect(guideRevealBindings('simulator', handlers)).toEqual({
      scope: { 'data-guide-scope': '' },
      scopeEvents: { 'guide-reveal': handlers.reveal, 'guide-conceal': handlers.conceal },
      reveal: { 'data-guide-reveal': '' },
    })
    expect(guideRevealBindings(undefined, handlers).scope).toEqual({})
  })

  it('reveals marked targets and returns their scope', () => {
    const scope = {} as HTMLElement
    const events: string[] = []
    const target = {
      hasAttribute: (name: string) => name === 'data-guide-reveal',
      closest: (selector: string) => (selector === '[data-guide-scope]' ? scope : null),
      dispatchEvent: (event: Event) => events.push(event.type),
    } as unknown as HTMLElement
    expect(revealGuideTarget(target)).toBe(scope)
    expect(events).toEqual(['guide-reveal'])
    expect(revealGuideTarget({ hasAttribute: () => false } as unknown as HTMLElement)).toBe(
      undefined,
    )
  })
})
