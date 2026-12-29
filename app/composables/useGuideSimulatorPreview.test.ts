import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { GUIDE_ATTR, GUIDE_EVENT } from '../lib/guide/markers'
import { useGuideSimulatorPreview } from './useGuideSimulatorPreview'

function setup({ desktop = true, open = false } = {}) {
  const isOpen = ref(open)
  const isSimulating = ref(open)
  const amount = ref(100)
  const { guideBindings, guidePanelEvents } = useGuideSimulatorPreview({
    target: () => 'simulator',
    isDesktop: ref(desktop),
    isOpen,
    isSimulating,
    inputs: [amount],
  })
  const events = guideBindings.value.scopeEvents as Record<string, () => void>
  const panel = guidePanelEvents as Record<string, (event: unknown) => void>
  return {
    isOpen,
    isSimulating,
    amount,
    bindings: guideBindings.value,
    reveal: () => events[GUIDE_EVENT.reveal]!(),
    conceal: () => events[GUIDE_EVENT.conceal]!(),
    fire: (type: string, event: unknown = {}) => panel[type]?.(event),
    click: (onButton: boolean) =>
      panel.click!({ target: { closest: () => (onButton ? {} : null) } }),
  }
}

describe('useGuideSimulatorPreview', () => {
  it('reveals the panel without starting a simulation and conceals it again', () => {
    const s = setup()
    expect(s.bindings.reveal).toEqual({ [GUIDE_ATTR.reveal]: '' })
    s.reveal()
    expect(s.isOpen.value).toBe(true)
    expect(s.isSimulating.value).toBe(false)
    s.conceal()
    expect(s.isOpen.value).toBe(false)
  })

  it('stays open and simulates once an input event engages it', () => {
    const s = setup()
    s.reveal()
    s.fire('input')
    s.conceal()
    expect(s.isOpen.value).toBe(true)
    expect(s.isSimulating.value).toBe(true)
  })

  it('engages when an input value changes or a button is clicked', async () => {
    const changed = setup()
    changed.reveal()
    changed.amount.value = 200
    await nextTick()
    expect(changed.isSimulating.value).toBe(true)

    const clicked = setup()
    clicked.reveal()
    clicked.click(false)
    expect(clicked.isSimulating.value).toBe(false)
    clicked.click(true)
    expect(clicked.isSimulating.value).toBe(true)
  })

  it('ignores non-editing keys', () => {
    const s = setup()
    s.reveal()
    for (const key of ['Tab', 'Shift', 'Escape', 'PageDown']) {
      s.fire('keydown', { key })
      s.fire('keyup', { key })
    }
    expect(s.isSimulating.value).toBe(false)
    s.conceal()
    expect(s.isOpen.value).toBe(false)
  })

  it('leaves a panel the user opened alone', () => {
    const s = setup({ open: true })
    s.reveal()
    s.conceal()
    expect(s.isOpen.value).toBe(true)
    expect(s.isSimulating.value).toBe(true)
  })

  it('does not reveal on mobile or engage outside a preview', () => {
    const s = setup({ desktop: false })
    s.reveal()
    s.fire('input')
    expect(s.isOpen.value).toBe(false)
    expect(s.isSimulating.value).toBe(false)
  })
})
