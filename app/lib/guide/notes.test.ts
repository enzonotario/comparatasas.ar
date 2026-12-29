import { describe, expect, it } from 'vitest'
import { maxGuideRate, maxRateNote } from './notes'

describe('guide notes', () => {
  it('picks the highest positive rate', () => {
    expect(maxGuideRate([1.5, null, Number.NaN, 3, 0])).toBe(3)
    expect(maxRateNote([2, 12.5], 'TNA más alta:')).toBe('TNA más alta: 12.50%.')
  })

  it('hides the note without data', () => {
    expect(maxRateNote([], 'TNA más alta:')).toBeUndefined()
    expect(maxRateNote([0, undefined, -1], 'TNA más alta:')).toBeUndefined()
  })
})
