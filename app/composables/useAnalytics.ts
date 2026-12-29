import type { AnalyticsCategory } from '~/lib/analytics-categories'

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

  function trackGuide(params: {
    action: 'open' | 'complete' | 'close' | 'dismiss' | 'next_link' | 'fallback'
    route: string
    step?: string
    linkUrl?: string
    fallback?: 'audio' | '3d' | '3d-preload' | 'load'
  }) {
    gtag('event', `guide_${params.action}`, {
      event_category: 'guide',
      guide_route: params.route,
      ...(params.fallback ? { guide_fallback: params.fallback } : {}),
      ...(params.step ? { guide_step: params.step } : {}),
      ...(params.linkUrl ? { link_url: params.linkUrl } : {}),
    })
  }

  return {
    trackProviderClick,
    trackSponsorClick,
    trackGuide,
  }
}
