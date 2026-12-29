import type { AnalyticsCategory } from '~/lib/analytics-categories'
import type { GuideEvent } from '~/lib/guide/analytics'

/** Sent when a caller omits `contentType`; callers should pass an explicit category. */
const FALLBACK_CONTENT_TYPE = 'link'

export function useAnalytics() {
  const { gtag } = useGtag()

  function trackProviderClick(params: {
    providerName: string
    providerUrl: string
    section: string
    /** Canonical category (`ANALYTICS_CATEGORY`) or a product type label. */
    contentType?: AnalyticsCategory | (string & {})
    /**
     * Optional detail (e.g. a criptopeso token). Sent as the `content_detail`
     * event parameter; GA4 keeps it but only reports it once registered as a
     * custom dimension.
     */
    contentDetail?: string
  }) {
    gtag('event', 'provider_click', {
      event_category: 'outbound',
      provider_name: params.providerName,
      link_url: params.providerUrl,
      section: params.section,
      content_type: params.contentType || FALLBACK_CONTENT_TYPE,
      ...(params.contentDetail ? { content_detail: params.contentDetail } : {}),
    })
  }

  function trackSponsorClick(params: {
    sponsorName: string
    sponsorUrl: string
    bannerId: number
  }) {
    gtag('event', 'sponsor_click', {
      event_category: 'advertising',
      sponsor_name: params.sponsorName,
      link_url: params.sponsorUrl,
      banner_id: params.bannerId,
    })
  }

  /** Page guide events; see docs/guide-analytics.md. */
  function trackGuide(params: GuideEvent) {
    if (import.meta.server) return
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
        Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)),
      )
    } catch {
      // Blocked or broken analytics must not affect the guide.
    }
  }

  return {
    trackProviderClick,
    trackSponsorClick,
    trackGuide,
  }
}
