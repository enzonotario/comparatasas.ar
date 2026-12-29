export type GuideLauncher = '3d' | 'image'
export type GuideSource = 'mascot' | 'invitation'
export type GuideStepVia = 'playback' | 'skip'
export type GuideCloseReason = 'button' | 'escape' | 'navigation' | 'pagehide'
export type GuideControl = 'pause' | 'resume' | 'previous' | 'next' | 'mute' | 'unmute'
export type GuideSound = 'on' | 'off' | 'unavailable'

export interface GuideEvent {
  action:
    | 'view'
    | 'open'
    | 'replay'
    | 'step'
    | 'control'
    | 'complete'
    | 'close'
    | 'dismiss'
    | 'next_link'
    | 'fallback'
  route: string
  step?: string
  stepPosition?: number
  stepVia?: GuideStepVia
  launcher?: GuideLauncher
  invitation?: 'shown' | 'hidden'
  source?: GuideSource
  control?: GuideControl
  seconds?: number
  sound?: GuideSound
  reason?: GuideCloseReason
  linkUrl?: string
  linkPosition?: number
  fallback?: 'audio' | '3d' | '3d-preload' | 'load'
}

type Gtag = (command: 'event', name: string, params: Record<string, string | number>) => void

/** Send a page guide event to GA4. Failures are swallowed. */
export function sendGuideEvent(gtag: Gtag, params: GuideEvent) {
  const values: Record<string, string | number | undefined> = {
    event_category: 'guide',
    guide_route: params.route,
    guide_fallback: params.fallback,
    guide_step: params.step,
    guide_step_position: params.stepPosition,
    guide_step_via: params.stepVia,
    guide_launcher: params.launcher,
    guide_invitation: params.invitation,
    guide_source: params.source,
    guide_control: params.control,
    guide_seconds: params.seconds,
    guide_sound: params.sound,
    guide_close_reason: params.reason,
    link_url: params.linkUrl,
    guide_link_position: params.linkPosition,
  }
  try {
    gtag(
      'event',
      `guide_${params.action}`,
      Object.fromEntries(
        Object.entries(values).filter(
          (entry): entry is [string, string | number] => entry[1] !== undefined,
        ),
      ),
    )
  } catch {
    // Blocked or broken analytics must not affect the guide.
  }
}
