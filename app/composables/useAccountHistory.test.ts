import { describe, expect, it, vi } from 'vitest'
import { fetchAccountHistories, type AccountHistoryItem } from './useAccountHistory'

const record: AccountHistoryItem = {
  fecha: '2026-01-01',
  tna: 0.2,
  tea: 0.22,
  tope: null,
  condiciones: null,
  condicionesCorto: null,
}

describe('fetchAccountHistories', () => {
  it('keeps the histories that loaded when another one fails', async () => {
    const result = await fetchAccountHistories(['a', 'b', 'c'], async (slug) => {
      if (slug === 'b') throw new Error('500')
      return [record]
    })
    expect(Object.keys(result.histories)).toEqual(['a', 'c'])
    expect(result.failed).toEqual(['b'])
  })

  it('starts every request without waiting for the previous one', () => {
    const fetchHistory = vi.fn(() => new Promise<AccountHistoryItem[]>(() => {}))
    void fetchAccountHistories(['a', 'b'], fetchHistory)
    expect(fetchHistory).toHaveBeenCalledTimes(2)
  })
})
