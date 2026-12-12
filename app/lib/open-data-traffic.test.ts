import { describe, expect, it } from 'vitest'
import {
  buildMonthlyUsers,
  buildTrafficSeries,
  channelLabel,
  deviceLabel,
  findWindow,
  formatYearMonth,
  type TrafficDailyRow,
} from './open-data-traffic'

function day(date: string, users: number, sessions: number, views: number): TrafficDailyRow {
  return {
    date,
    active_users: users,
    new_users: 0,
    sessions,
    page_views: views,
    engaged_sessions: 0,
    avg_session_duration: 0,
    engagement_rate: 0,
  }
}

describe('buildTrafficSeries', () => {
  const rows = [day('20261212', 10, 12, 30), day('20261210', 5, 6, 9), day('20261209', 1, 1, 1)]

  it('builds zero-filled users/sessions/views series for the last N days', () => {
    const series = buildTrafficSeries(rows, 3)
    expect(series.map((s) => s.provider)).toEqual([
      'Usuarios por día',
      'Sesiones',
      'Páginas vistas',
    ])
    expect(series[0]!.points.map((p) => [p.date, p.value])).toEqual([
      ['2026-12-10', 5],
      ['2026-12-11', 0],
      ['2026-12-12', 10],
    ])
    expect(series[2]!.total).toBe(39)
  })

  it('covers every available day when no range is given', () => {
    expect(buildTrafficSeries(rows, null)[0]!.points).toHaveLength(4)
  })

  it('returns no series without data', () => {
    expect(buildTrafficSeries([], 30)).toEqual([])
  })
})

describe('buildMonthlyUsers', () => {
  it('sorts months and keeps GA monthly uniques as-is', () => {
    expect(
      buildMonthlyUsers([
        { ...day('', 0, 0, 0), year_month: '202612', active_users: 900 },
        { ...day('', 0, 0, 0), year_month: '202611', active_users: 1200 },
      ]),
    ).toEqual([
      { date: '2026-11-01', series: 'Usuarios únicos del mes', value: 1200 },
      { date: '2026-12-01', series: 'Usuarios únicos del mes', value: 900 },
    ])
  })
})

describe('labels', () => {
  it('translates devices and channels with fallbacks', () => {
    expect(deviceLabel('mobile')).toBe('Móvil')
    expect(deviceLabel('watch')).toBe('watch')
    expect(channelLabel('Organic Search')).toBe('Búsqueda orgánica')
    expect(channelLabel('Something')).toBe('Something')
    expect(formatYearMonth('202612')).toMatch(/dic/i)
  })

  it('finds summary windows', () => {
    const summary = {
      generated_at: '',
      windows: [
        {
          ...day('', 3, 0, 0),
          key: '30d' as const,
          label: '',
          start_date: '',
          end_date: '',
          pages_per_session: 0,
        },
      ],
    }
    expect(findWindow(summary, '30d')?.active_users).toBe(3)
    expect(findWindow(summary, '7d')).toBeUndefined()
    expect(findWindow(null, '30d')).toBeUndefined()
  })
})
