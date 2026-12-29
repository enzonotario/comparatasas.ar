import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fondos/comparar',
  readyTarget: 'compare-picker',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Acá comparás fondos comunes de inversión lado a lado.',
    },
    {
      id: 'picker',
      anim: 'point',
      highlight: 'compare-picker',
      text: 'Con el buscador elegís qué fondos comparar, siempre en la misma moneda.',
    },
    {
      id: 'metrics',
      anim: 'point',
      highlight: 'compare-metrics',
      text: 'Después ves su patrimonio, que es la plata que manejan, y cuánto rindieron en distintos períodos.',
    },
    {
      id: 'chart',
      anim: 'point',
      highlight: 'compare-chart',
      text: 'El gráfico muestra cómo evolucionó cada uno en el período que elijas.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Recordá que estos rendimientos son del pasado y no aseguran los que vienen.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá el panorama del mercado o volvé al catálogo.',
    },
  ],
  next: [
    { label: 'Mercado de fondos', to: '/fondos/mercado' },
    { label: 'Catálogo de fondos', to: '/fondos' },
  ],
})
