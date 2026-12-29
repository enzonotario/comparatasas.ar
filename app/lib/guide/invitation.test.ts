import { describe, expect, it } from 'vitest'
import {
  hideInvitationFor,
  INVITATION_KEY,
  isInvitationHidden,
  LEGACY_INVITATION_KEY,
} from './invitation'

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  })
}

describe('guide invitation', () => {
  it('hides only the page where the guide was opened', () => {
    const storage = memory()
    hideInvitationFor('/a', 'open', storage)
    hideInvitationFor('/b', 'open', storage)
    hideInvitationFor('/c', 'open', storage)
    expect(isInvitationHidden('/a/', storage)).toBe(true)
    expect(isInvitationHidden('/d', storage)).toBe(false)
  })

  it('keeps other pages after one dismissal and stops after two', () => {
    const storage = memory()
    hideInvitationFor('/a', 'dismiss', storage)
    hideInvitationFor('/a', 'dismiss', storage)
    expect(isInvitationHidden('/a', storage)).toBe(true)
    expect(isInvitationHidden('/b', storage)).toBe(false)
    hideInvitationFor('/b', 'dismiss', storage)
    expect(isInvitationHidden('/c', storage)).toBe(true)
  })

  it('keeps the earlier dismissal of /plazos-fijos', () => {
    const storage = memory({ [LEGACY_INVITATION_KEY]: '1' })
    expect(isInvitationHidden('/plazos-fijos', storage)).toBe(true)
    expect(isInvitationHidden('/fondos', storage)).toBe(false)
  })

  it('survives broken or unavailable storage', () => {
    expect(isInvitationHidden('/a', memory({ [INVITATION_KEY]: '{' }))).toBe(false)
    expect(isInvitationHidden('/a', memory({ [INVITATION_KEY]: 'null' }))).toBe(false)
    const blocked = () => {
      throw new Error('blocked')
    }
    expect(isInvitationHidden('/a', blocked)).toBe(false)
    expect(() => hideInvitationFor('/a', 'open', blocked)).not.toThrow()
  })
})
