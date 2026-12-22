import { describe, expect, it } from 'vitest'
import {
  nearestPointIndex,
  pointerRatio,
  pointRatio,
  tooltipShiftPercent,
  viewportNudge,
} from './sparkline-hover'

describe('pointerRatio', () => {
  it('maps a pointer to its position inside the box', () => {
    expect(pointerRatio(150, 100, 200)).toBe(0.25)
    expect(pointerRatio(100, 100, 200)).toBe(0)
    expect(pointerRatio(300, 100, 200)).toBe(1)
  })

  it('clamps positions outside the box and handles empty boxes', () => {
    expect(pointerRatio(50, 100, 200)).toBe(0)
    expect(pointerRatio(400, 100, 200)).toBe(1)
    expect(pointerRatio(150, 100, 0)).toBe(0)
  })
})

describe('nearestPointIndex', () => {
  it('picks the closest evenly spaced point', () => {
    expect(nearestPointIndex(0, 5)).toBe(0)
    expect(nearestPointIndex(0.12, 5)).toBe(0)
    expect(nearestPointIndex(0.13, 5)).toBe(1)
    expect(nearestPointIndex(0.5, 5)).toBe(2)
    expect(nearestPointIndex(0.9, 5)).toBe(4)
    expect(nearestPointIndex(1, 5)).toBe(4)
  })

  it('clamps out-of-range positions', () => {
    expect(nearestPointIndex(-1, 30)).toBe(0)
    expect(nearestPointIndex(2, 30)).toBe(29)
    expect(nearestPointIndex(Number.NaN, 30)).toBe(0)
  })

  it('handles tiny series', () => {
    expect(nearestPointIndex(0.7, 1)).toBe(0)
    expect(nearestPointIndex(0.5, 0)).toBe(-1)
  })
})

describe('pointRatio', () => {
  it('is the inverse of nearestPointIndex', () => {
    expect(pointRatio(0, 5)).toBe(0)
    expect(pointRatio(2, 5)).toBe(0.5)
    expect(pointRatio(4, 5)).toBe(1)
    for (let index = 0; index < 31; index++) {
      expect(nearestPointIndex(pointRatio(index, 31), 31)).toBe(index)
    }
  })

  it('centers a single point', () => {
    expect(pointRatio(0, 1)).toBe(0.5)
  })
})

describe('tooltipShiftPercent', () => {
  it('keeps the tooltip inside the card at the edges', () => {
    expect(tooltipShiftPercent(0)).toBe(-0)
    expect(tooltipShiftPercent(0.5)).toBe(-50)
    expect(tooltipShiftPercent(1)).toBe(-100)
    expect(tooltipShiftPercent(3)).toBe(-100)
  })
})

describe('viewportNudge', () => {
  it('leaves a tooltip that fits alone', () => {
    expect(viewportNudge(100, 150, 375)).toBe(0)
    expect(viewportNudge(8, 150, 375)).toBe(0)
    expect(viewportNudge(217, 150, 375)).toBe(0)
  })

  it('pushes a tooltip back from the left and right edges', () => {
    expect(viewportNudge(-12, 150, 375)).toBe(20)
    expect(viewportNudge(250, 150, 375)).toBe(-33)
  })

  it('aligns a tooltip wider than the viewport to the left margin', () => {
    expect(viewportNudge(30, 400, 375)).toBe(-22)
  })
})
