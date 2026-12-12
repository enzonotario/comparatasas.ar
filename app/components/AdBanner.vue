<script setup>
import { withOutboundUtm } from '~/lib/outbound-url'
import { trackedClickListeners } from '~/lib/tracked-click'

const { trackSponsorClick } = useAnalytics()

const { width } = useWindowSize()

const cocosLink = withOutboundUtm('https://rs710.app.link/app-cocos-capital', 'banner', {
  campaign: 'cocos',
})

const desktopAds = [
  {
    src: '/assets/cocos-desktop.jpeg',
    link: cocosLink,
  },
]
const mobileAds = [
  {
    src: '/assets/cocos-mobile.jpeg',
    link: cocosLink,
  },
]

const mode = computed(() => (width.value >= 768 ? 'desktop' : 'mobile'))

const ads = computed(() => (mode.value === 'desktop' ? desktopAds : mobileAds))

// House ad, not a SponsorBanner entry: `bannerId: 0` marks it.
function trackAdClick() {
  trackSponsorClick({ sponsorName: 'Cocos Capital', sponsorUrl: ads.value[0].link, bannerId: 0 })
}
</script>

<template>
  <div class="sm:px-7">
    <div class="relative">
      <a
        :href="ads[0].link"
        target="_blank"
        rel="noopener noreferrer"
        v-on="trackedClickListeners(trackAdClick)"
      >
        <img :src="ads[0].src" :alt="'Ad'" fetchpriority="high" class="w-full rounded-lg" />
      </a>

      <!-- Ad indicator -->
      <div class="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
        Ad
      </div>
    </div>
  </div>
</template>
