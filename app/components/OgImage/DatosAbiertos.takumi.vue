<script setup lang="ts">
import { resolveOpenDataProviderLogo } from '~/lib/open-data-icons'
import { KPI_COLORS } from '~/lib/open-data-kpi-trends'
import type { OgOpenDataKpi, OgOpenDataProvider } from '~/utils/og-data'

const props = defineProps<{
  title: string
  /** Shown instead of the stats when the open data could not be loaded. */
  subtitle: string
  /** `DD/MM/YYYY al DD/MM/YYYY`; without it the card renders the static fallback. */
  range?: string
  kpis?: OgOpenDataKpi[]
  /** Provider names (not logo URLs) keep the OG URL short; logos resolve here. */
  providers?: OgOpenDataProvider[]
}>()

const KPI_ACCENTS = [KPI_COLORS.sessions, KPI_COLORS.users, KPI_COLORS.clicks]

const TREND_STYLES = {
  up: { background: 'rgba(16, 185, 129, 0.14)', color: '#047857' },
  down: { background: 'rgba(239, 68, 68, 0.12)', color: '#b91c1c' },
  flat: { background: 'rgba(100, 116, 139, 0.14)', color: '#475569' },
} as const

const hasStats = computed(() => Boolean(props.range && props.kpis?.length))

const providerRows = computed(() =>
  (props.providers ?? []).slice(0, 5).map((provider) => ({
    ...provider,
    logo: resolveOpenDataProviderLogo(provider.name),
    initials: provider.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]!.toUpperCase())
      .join(''),
  })),
)
</script>

<template>
  <div
    :style="{
      display: 'flex',
      width: '1200px',
      height: '630px',
      background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 55%, #ecfeff 100%)',
      color: '#0f172a',
      fontFamily: '\'Inter\', system-ui, sans-serif',
      padding: '48px 56px',
      boxSizing: 'border-box',
      position: 'relative',
      overflow: 'hidden',
    }"
  >
    <div
      :style="{
        position: 'absolute',
        right: '0',
        bottom: '0',
        width: hasStats ? '200px' : '440px',
        height: hasStats ? '200px' : '440px',
        backgroundImage: 'url(/assets/logo-grande.png)',
        backgroundSize: 'contain',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        opacity: hasStats ? '0.05' : '0.35',
      }"
    />

    <div
      :style="{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
      }"
    >
      <div
        :style="{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '24px',
        }"
      >
        <div :style="{ display: 'flex', flexDirection: 'column' }">
          <div :style="{ fontSize: '20px', color: '#475569', fontWeight: '800' }">
            ComparaTasas.ar
          </div>
          <div
            :style="{
              marginTop: '10px',
              fontSize: '64px',
              lineHeight: '1',
              letterSpacing: '-0.05em',
              fontWeight: '900',
              color: '#020617',
            }"
          >
            {{ title }}
          </div>
        </div>

        <div
          v-if="hasStats"
          :style="{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }"
        >
          <div
            :style="{
              display: 'flex',
              borderRadius: '999px',
              background: '#312e81',
              color: '#ffffff',
              padding: '9px 16px',
              fontSize: '17px',
              fontWeight: '800',
            }"
          >
            Últimos 30 días
          </div>
          <div :style="{ display: 'flex', fontSize: '17px', color: '#64748b', fontWeight: '700' }">
            {{ range }}
          </div>
        </div>
      </div>

      <template v-if="hasStats">
        <div :style="{ display: 'flex', gap: '18px', marginTop: '30px' }">
          <div
            v-for="(kpi, index) in kpis!.slice(0, 3)"
            :key="kpi.label"
            :style="{
              display: 'flex',
              flexDirection: 'column',
              flex: '1',
              borderRadius: '22px',
              background: 'rgba(255,255,255,0.94)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              boxShadow: '0 14px 30px rgba(15, 23, 42, 0.06)',
              padding: '22px 24px',
            }"
          >
            <div
              :style="{
                display: 'flex',
                width: '44px',
                height: '6px',
                borderRadius: '999px',
                marginBottom: '14px',
                background: KPI_ACCENTS[index] ?? '#6366f1',
              }"
            />
            <div
              :style="{
                display: 'flex',
                fontSize: '15px',
                fontWeight: '800',
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }"
            >
              {{ kpi.label }}
            </div>
            <div
              :style="{
                display: 'flex',
                marginTop: '8px',
                fontSize: '58px',
                lineHeight: '1',
                fontWeight: '900',
                letterSpacing: '-0.03em',
                color: '#020617',
              }"
            >
              {{ kpi.value }}
            </div>
            <div :style="{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }">
              <template v-if="kpi.delta && kpi.trend">
                <div
                  :style="{
                    display: 'flex',
                    borderRadius: '999px',
                    padding: '4px 10px',
                    fontSize: '16px',
                    fontWeight: '800',
                    ...TREND_STYLES[kpi.trend],
                  }"
                >
                  {{ kpi.delta }}
                </div>
                <div :style="{ display: 'flex', fontSize: '14px', color: '#64748b' }">
                  vs 30 días anteriores
                </div>
              </template>
            </div>
          </div>
        </div>

        <div
          v-if="providerRows.length"
          :style="{ display: 'flex', flexDirection: 'column', marginTop: '26px' }"
        >
          <div
            :style="{
              display: 'flex',
              fontSize: '15px',
              fontWeight: '800',
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }"
          >
            Proveedores con más clics
          </div>
          <div :style="{ display: 'flex', gap: '12px', marginTop: '12px' }">
            <div
              v-for="(provider, index) in providerRows"
              :key="provider.name"
              :style="{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
                flex: '1',
                minWidth: '0',
                borderRadius: '20px',
                background: index === 0 ? 'rgba(238,242,255,0.98)' : 'rgba(255,255,255,0.92)',
                border:
                  index === 0
                    ? '1px solid rgba(129, 140, 248, 0.35)'
                    : '1px solid rgba(148, 163, 184, 0.16)',
                padding: '16px 12px',
              }"
            >
              <div
                :style="{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: '0',
                  width: '60px',
                  height: '60px',
                  borderRadius: '999px',
                  background: '#ffffff',
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  overflow: 'hidden',
                  fontSize: '17px',
                  fontWeight: '900',
                  color: '#334155',
                }"
              >
                <img
                  v-if="provider.logo"
                  :src="provider.logo"
                  :alt="provider.name"
                  width="60"
                  height="60"
                  :style="{ width: '60px', height: '60px', objectFit: 'cover' }"
                />
                <template v-else>{{ provider.initials }}</template>
              </div>
              <div
                :style="{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  maxWidth: '100%',
                }"
              >
                <div
                  :style="{
                    display: 'flex',
                    maxWidth: '100%',
                    fontSize: '20px',
                    fontWeight: '800',
                    color: '#020617',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }"
                >
                  {{ provider.name }}
                </div>
                <div
                  :style="{
                    display: 'flex',
                    fontSize: '16px',
                    color: '#64748b',
                    fontWeight: '600',
                  }"
                >
                  {{ provider.clicks }} clics
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div
        v-else
        :style="{
          display: 'flex',
          marginTop: '28px',
          maxWidth: '640px',
          fontSize: '30px',
          fontWeight: '500',
          lineHeight: '1.35',
          color: '#475569',
        }"
      >
        {{ subtitle }}
      </div>
    </div>
  </div>
</template>
