import { describe, expect, it, vi } from 'vitest'
import { trackedClickListeners, trackedClickProps } from './tracked-click'

function mouse(button: number) {
  return { button, stopPropagation: vi.fn() } as unknown as MouseEvent
}

describe('trackedClickListeners', () => {
  it('tracks primary clicks', () => {
    const track = vi.fn()
    trackedClickListeners(track).click(mouse(0))
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('tracks middle clicks and ignores right clicks', () => {
    const track = vi.fn()
    const { auxclick } = trackedClickListeners(track)
    auxclick(mouse(1))
    auxclick(mouse(2))
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('stops propagation of both events when asked', () => {
    const { click, auxclick } = trackedClickListeners(vi.fn(), { stop: true })
    const primary = mouse(0)
    const middle = mouse(1)
    click(primary)
    auxclick(middle)
    expect(primary.stopPropagation).toHaveBeenCalled()
    expect(middle.stopPropagation).toHaveBeenCalled()
  })
})

describe('trackedClickProps', () => {
  it('returns render-function listener props', () => {
    const track = vi.fn()
    const props = trackedClickProps(track)
    props.onClick()
    props.onAuxclick(mouse(1))
    expect(track).toHaveBeenCalledTimes(2)
  })
})
