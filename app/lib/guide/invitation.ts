import { normalizeGuideRoute } from './types'

export const INVITATION_KEY = 'page-guide:invitations'
/** Single flag from when `/plazos-fijos` was the only guided page. */
export const LEGACY_INVITATION_KEY = 'page-guide:invitation-dismissed'
const LEGACY_ROUTE = '/plazos-fijos'
/** Dismissals on different pages after which no invitation is shown anywhere. */
export const MAX_INVITATION_DISMISSALS = 2

type InvitationStorage = Pick<Storage, 'getItem' | 'setItem'>

interface InvitationState {
  /** Routes whose guide was opened or whose invitation was dismissed. */
  seen: string[]
  /** Routes where the invitation was dismissed. */
  dismissed: string[]
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

function read(storage: InvitationStorage): InvitationState {
  let state: Partial<InvitationState> = {}
  try {
    state = JSON.parse(storage.getItem(INVITATION_KEY) ?? '{}') ?? {}
  } catch {
    /* unreadable state */
  }
  const seen = strings(state.seen)
  if (storage.getItem(LEGACY_INVITATION_KEY) === '1' && !seen.includes(LEGACY_ROUTE)) {
    seen.push(LEGACY_ROUTE)
  }
  return { seen, dismissed: strings(state.dismissed) }
}

/**
 * Each page shows its invitation until the visitor opens or dismisses it
 * there. Dismissing it on several pages turns invitations off everywhere.
 */
export function isInvitationHidden(route: string, storage: () => InvitationStorage): boolean {
  try {
    const { seen, dismissed } = read(storage())
    return (
      seen.includes(normalizeGuideRoute(route)) || dismissed.length >= MAX_INVITATION_DISMISSALS
    )
  } catch {
    return false
  }
}

export function hideInvitationFor(
  route: string,
  reason: 'open' | 'dismiss',
  storage: () => InvitationStorage,
) {
  try {
    const store = storage()
    const key = normalizeGuideRoute(route)
    const state = read(store)
    if (!state.seen.includes(key)) state.seen.push(key)
    if (reason === 'dismiss' && !state.dismissed.includes(key)) state.dismissed.push(key)
    store.setItem(INVITATION_KEY, JSON.stringify(state))
  } catch {
    /* storage unavailable */
  }
}
