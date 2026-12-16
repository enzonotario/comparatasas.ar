import { describe, expect, it } from 'vitest'
import { CATEGORY, getCategoryForProvider } from './analytics-categories'
import {
  buildClicksByCategory,
  buildClicksBySection,
  buildClickWindows,
  buildDailyTrendBySection,
  buildTopProvidersBySection,
  buildDailyTrend,
  buildEventTypeTotals,
  buildProviderComparison,
  buildProviderTrend,
  buildTopProviders,
  dedupeOutboundClicks,
  totalClicks,
  type EventRow,
} from './analytics-clicks'

const GALICIA = 'https://www.galicia.ar/personas?ref=comparatasas'
const DOLARAPP =
  'https://www.dolarapp.com/es-AR?utm_source=comparatasas&utm_medium=banner&utm_campaign=comparatasas_a'

function row(partial: Partial<EventRow> & Pick<EventRow, 'eventName' | 'clicks'>): EventRow {
  return {
    date: '20261201',
    providerUrl: GALICIA,
    contentType: '',
    section: '',
    ...partial,
  }
}

const providerClick = (clicks: number, extra: Partial<EventRow> = {}) =>
  row({
    eventName: 'provider_click',
    contentType: CATEGORY.cuentaRemunerada,
    clicks,
    ...extra,
  })
const autoClick = (clicks: number, extra: Partial<EventRow> = {}) =>
  row({ eventName: 'click', contentType: '(not set)', clicks, ...extra })

describe('dedupeOutboundClicks', () => {
  it('categorizes automatic clicks by the page where they happened', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(3, { pagePath: '/plazos-fijos/uva-precancelable' }),
    ])
    expect(clicks).toEqual([
      expect.objectContaining({
        category: CATEGORY.pfUvaPrecancelable,
        source: 'click',
        clicks: 3,
      }),
    ])
  })

  it('deduplicates per page: explicit and automatic clicks on the same page overlap', () => {
    const clicks = dedupeOutboundClicks([
      providerClick(2, { pagePath: '/' }),
      autoClick(2, { pagePath: '/' }),
      autoClick(5, { pagePath: '/plazos-fijos' }),
    ])
    expect(totalClicks(clicks)).toBe(7)
    expect(clicks).toEqual([
      expect.objectContaining({
        category: CATEGORY.cuentaRemunerada,
        source: 'provider_click',
        clicks: 2,
      }),
      expect.objectContaining({ category: CATEGORY.plazoFijo, source: 'click', clicks: 5 }),
    ])
  })

  it('counts automatic clicks alone with the legacy provider category', () => {
    const clicks = dedupeOutboundClicks([autoClick(7)])
    expect(clicks).toEqual([
      {
        date: '20261201',
        provider: 'Banco Galicia',
        category: getCategoryForProvider('Banco Galicia'),
        source: 'click',
        clicks: 7,
      },
    ])
  })

  it('counts provider_click alone with its content type category', () => {
    const clicks = dedupeOutboundClicks([providerClick(4)])
    expect(clicks).toEqual([
      {
        date: '20261201',
        provider: 'Banco Galicia',
        category: CATEGORY.cuentaRemunerada,
        source: 'provider_click',
        clicks: 4,
      },
    ])
  })

  it('takes the automatic clicks in excess of provider_click when click >= provider_click', () => {
    const clicks = dedupeOutboundClicks([autoClick(10), providerClick(6)])
    expect(totalClicks(clicks)).toBe(10)
    expect(clicks).toContainEqual(
      expect.objectContaining({
        source: 'provider_click',
        category: CATEGORY.cuentaRemunerada,
        clicks: 6,
      }),
    )
    expect(clicks).toContainEqual(
      expect.objectContaining({
        source: 'click',
        category: getCategoryForProvider('Banco Galicia'),
        clicks: 4,
      }),
    )
  })

  it('keeps provider_click and drops the automatic clicks when provider_click > click', () => {
    // Mixed day (old PWA sends only `click`, some explicit events lack the automatic one):
    // max() keeps 9 even if the true number could be higher. See the tradeoff note.
    const clicks = dedupeOutboundClicks([autoClick(5), providerClick(9)])
    expect(totalClicks(clicks)).toBe(9)
    expect(clicks.every((click) => click.source === 'provider_click')).toBe(true)
  })

  it('dedupes per resolved provider across URL variants, sections and content types', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(6, {
        providerUrl: 'https://www.galicia.ar/personas?ref=comparatasas&utm_source=x',
      }),
      autoClick(2, { providerUrl: GALICIA }),
      providerClick(3, { section: 'a' }),
      providerClick(2, { contentType: CATEGORY.plazoFijo }),
    ])
    expect(totalClicks(clicks)).toBe(8)
    expect(clicks.find((click) => click.source === 'click')?.clicks).toBe(3)
  })

  it('does not dedupe across days', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(5, { date: '20261201' }),
      providerClick(5, { date: '20261202' }),
    ])
    expect(totalClicks(clicks)).toBe(10)
  })

  it('keeps clicks to unknown URLs as they are', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(3, { providerUrl: 'https://github.com/enzonotario/comparatasas.ar' }),
      autoClick(2, { providerUrl: 'https://some-unknown-site.example/' }),
      autoClick(1, { providerUrl: '' }),
    ])
    expect(totalClicks(clicks)).toBe(6)
    expect(clicks.find((click) => click.provider === 'GitHub')?.category).toBe(CATEGORY.sponsors)
    expect(clicks.find((click) => click.provider === null)?.clicks).toBe(1)
  })

  it('counts sponsor_click as provider_click, since sponsor anchors also fire click', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(5, { providerUrl: DOLARAPP, pagePath: '/plazos-fijos' }),
      row({
        eventName: 'sponsor_click',
        providerUrl: DOLARAPP,
        pagePath: '/plazos-fijos',
        clicks: 4,
      }),
    ])
    expect(totalClicks(clicks)).toBe(5)
    expect(clicks).toContainEqual(
      expect.objectContaining({ provider: 'ARQ', source: 'provider_click', clicks: 4 }),
    )
    expect(clicks.some((click) => (click.source as string) === 'sponsor_click')).toBe(false)
    expect(clicks.every((click) => click.category === CATEGORY.remesas)).toBe(true)
  })

  it('unifies historical DolarApp, arqfinance and ARQ clicks under ARQ', () => {
    const clicks = dedupeOutboundClicks([
      providerClick(2, {
        providerUrl: 'https://arqfinance.com/?ref=comparatasas',
        contentType: CATEGORY.remesas,
      }),
      autoClick(3, { providerUrl: DOLARAPP, date: '20250101' }),
      row({
        eventName: 'sponsor_click',
        providerUrl: 'https://www.arqfinance.com/referrals/arr',
        clicks: 1,
        date: '20250102',
      }),
    ])
    expect(buildTopProviders(clicks)).toEqual([
      { provider: 'ARQ', total_clicks: 6, days_active: 3 },
    ])
    expect(buildClicksByCategory(clicks)).toEqual([
      expect.objectContaining({ category: CATEGORY.remesas, total_clicks: 6, provider_count: 1 }),
    ])
  })

  it('adds provider_click and sponsor_click before comparing with click', () => {
    const clicks = dedupeOutboundClicks([
      autoClick(6),
      providerClick(3),
      row({ eventName: 'sponsor_click', clicks: 2 }),
    ])
    expect(totalClicks(clicks)).toBe(6)
  })

  it('ignores empty or non-positive counts', () => {
    expect(dedupeOutboundClicks([autoClick(0), providerClick(-1)])).toEqual([])
  })
})

describe('endpoint builders', () => {
  const rows = [
    autoClick(10),
    providerClick(6),
    autoClick(3, { date: '20261202' }),
    autoClick(5, { providerUrl: DOLARAPP }),
    row({ eventName: 'sponsor_click', providerUrl: DOLARAPP, clicks: 5 }),
  ]
  const clicks = dedupeOutboundClicks(rows)

  it('share the deduplicated total', () => {
    const total = totalClicks(clicks)
    expect(total).toBe(18)
    const sum = <T>(list: T[], pick: (item: T) => number) =>
      list.reduce((acc, item) => acc + pick(item), 0)
    expect(sum(buildDailyTrend(clicks), (r) => r.clicks)).toBe(total)
    expect(sum(buildProviderComparison(clicks), (r) => r.total_clicks)).toBe(total)
    expect(sum(buildClicksByCategory(clicks), (r) => r.total_clicks)).toBe(total)
    expect(sum(buildTopProviders(clicks), (r) => r.total_clicks)).toBe(total)
  })

  it('leaves friendly pages out of the overall provider ranking', () => {
    const friendly = [
      ...clicks,
      {
        date: '20250101',
        provider: 'comparadolar.ar',
        category: 'Página Amiga',
        source: 'provider_click' as const,
        clicks: 99,
      },
    ]
    expect(buildTopProviders(friendly).map((r) => r.provider)).not.toContain('comparadolar.ar')
    expect(buildProviderTrend(friendly).map((r) => r.provider)).not.toContain('comparadolar.ar')
  })

  it('counts active days per provider', () => {
    expect(buildTopProviders(clicks)[0]).toEqual({
      provider: 'Banco Galicia',
      total_clicks: 13,
      days_active: 2,
    })
  })

  it('keeps raw overlapping counts in the event type breakdown, sponsors as provider clicks', () => {
    expect(buildEventTypeTotals(rows)).toEqual([
      { event_type: 'click', total_clicks: 18 },
      { event_type: 'provider_click', total_clicks: 11 },
    ])
  })

  it('reports no sponsor_click source in the comparison or the daily trend', () => {
    const sources = new Set([
      ...buildProviderComparison(clicks).map((r) => r.event_type),
      ...buildDailyTrend(clicks).map((r) => r.event_type),
    ])
    expect([...sources].sort()).toEqual(['click', 'provider_click'])
  })
})

describe('section builders', () => {
  const UALA = 'https://www.uala.com.ar/?ref=comparatasas'
  const rows: EventRow[] = [
    row({
      eventName: 'provider_click',
      providerUrl: UALA,
      contentType: CATEGORY.cuentaRemunerada,
      clicks: 6,
    }),
    row({
      eventName: 'provider_click',
      providerUrl: UALA,
      contentType: CATEGORY.billetera,
      clicks: 4,
    }),
    row({ eventName: 'provider_click', contentType: CATEGORY.plazoFijo, clicks: 5 }),
  ]
  const clicks = dedupeOutboundClicks(rows)

  it('section totals equal the sum of their categories', () => {
    const sections = buildClicksBySection(clicks)
    const categories = buildClicksByCategory(clicks)
    for (const section of sections) {
      const fromCategories = categories
        .filter((category) => category.section === section.section)
        .reduce((sum, category) => sum + category.total_clicks, 0)
      expect(section.total_clicks).toBe(fromCategories)
      expect(section.categories.reduce((sum, c) => sum + c.total_clicks, 0)).toBe(fromCategories)
    }
    expect(sections.find((s) => s.section === 'cuentas-billeteras')).toMatchObject({
      label: 'Cuentas y Billeteras',
      total_clicks: 10,
      provider_count: 1,
      top_providers: [{ provider: 'Ualá', clicks: 10 }],
    })
  })

  it('dedupes providers across the categories of a section', () => {
    expect(buildTopProvidersBySection(clicks)['cuentas-billeteras']).toEqual([
      { provider: 'Ualá', total_clicks: 10, days_active: 1 },
    ])
  })

  it('adds daily section totals', () => {
    expect(buildDailyTrendBySection(clicks)).toEqual([
      { date: '20261201', sections: { 'cuentas-billeteras': 10, 'plazos-fijos': 5 }, total: 15 },
    ])
  })
})

describe('buildClickWindows', () => {
  const ranges = [
    { key: '7d', label: 'Últimos 7 días', startDate: '20261205', endDate: '20261211' },
    { key: '30d', label: 'Últimos 30 días', startDate: '20261112', endDate: '20261211' },
    { key: 'all', label: 'Desde el inicio', startDate: '20261001', endDate: '20261211' },
  ]
  const rows: EventRow[] = [
    // Inside 7d: click 10 + provider_click 6 for the same provider → 10.
    autoClick(10, { date: '20261210' }),
    providerClick(6, { date: '20261210' }),
    // Inside 30d only.
    providerClick(4, { date: '20261120' }),
    // Inside all only, another month.
    autoClick(3, { date: '20261015' }),
    // Today (incomplete) is outside every window.
    autoClick(99, { date: '20261212' }),
  ]
  const result = buildClickWindows(rows, dedupeOutboundClicks(rows), ranges)

  it('dedupes inside each window and ends on the last complete day', () => {
    expect(result.windows['7d']).toMatchObject({
      start_date: '20261205',
      end_date: '20261211',
      total_clicks: 10,
      total_events: 16,
      unique_providers: 1,
      days_tracked: 1,
    })
    expect(result.windows['30d']?.total_clicks).toBe(14)
    expect(result.windows.all?.total_clicks).toBe(17)
  })

  it('keeps each window self-consistent', () => {
    for (const window of Object.values(result.windows)) {
      const byCategory = window.clicks_by_category.reduce((sum, row) => sum + row.total_clicks, 0)
      const comparison = window.provider_comparison.reduce((sum, row) => sum + row.total_clicks, 0)
      expect(byCategory).toBe(window.total_clicks)
      expect(comparison).toBe(window.total_clicks)
    }
  })

  it('adds the previous period totals only when a range asks for them', () => {
    const withPrevious = buildClickWindows(rows, dedupeOutboundClicks(rows), [
      {
        ...ranges[0]!,
        previous: { startDate: '20261113', endDate: '20261120' },
      },
      ranges[1]!,
    ])
    expect(withPrevious.windows['7d']?.previous).toEqual({
      start_date: '20261113',
      end_date: '20261120',
      total_clicks: 4,
      unique_providers: 1,
    })
    expect(withPrevious.windows['30d']?.previous).toBeNull()
  })

  it('counts the distinct providers of each bucket', () => {
    expect(result.daily.map((day) => day.providers)).toEqual([1, 1])
  })

  it('returns daily buckets for the longest day window and monthly buckets for all', () => {
    expect(result.daily.map((day) => [day.date, day.total])).toEqual([
      ['20261120', 4],
      ['20261210', 10],
    ])
    expect(result.daily[1]?.sources).toEqual({ provider_click: 6, click: 4 })
    expect(result.monthly.map((month) => [month.month, month.total])).toEqual([
      ['202610', 3],
      ['202611', 4],
      ['202612', 10],
    ])
  })
})
