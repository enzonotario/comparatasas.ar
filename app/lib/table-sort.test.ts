import { describe, expect, it } from 'vitest'
import { nextTableSortDesc } from './table-sort'

describe('nextTableSortDesc', () => {
  it('starts descending when the useful default is highest first', () => {
    expect(nextTableSortDesc(false, true)).toBe(true)
  })

  it('starts ascending when the useful default is lowest first', () => {
    expect(nextTableSortDesc(false, false)).toBe(false)
    expect(nextTableSortDesc(false)).toBe(false)
  })

  it('toggles from ascending to descending', () => {
    expect(nextTableSortDesc('asc', true)).toBe(true)
    expect(nextTableSortDesc('asc', false)).toBe(true)
  })

  it('toggles from descending to ascending', () => {
    expect(nextTableSortDesc('desc', true)).toBe(false)
    expect(nextTableSortDesc('desc', false)).toBe(false)
  })
})
