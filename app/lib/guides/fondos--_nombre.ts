import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fondos/[nombre]',
  readyTarget: 'fund-returns',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Este es el detalle de un fondo común de inversión.',
    },
    {
      id: 'returns',
      anim: 'point',
      highlight: 'fund-returns',
      text: 'Acá ves cuánto rindió el fondo en distintos períodos.',
    },
    {
      id: 'costs',
      anim: 'point',
      highlight: 'fund-costs',
      text: 'Después están la inversión mínima, los días que tarda en liquidarse y los honorarios.',
    },
    {
      id: 'holdings',
      anim: 'point',
      highlight: 'fund-holdings',
      text: 'La composición de cartera muestra en qué está invertida la plata.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Recordá que estos rendimientos son del pasado y no aseguran los que vienen.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Podés comparar fondos o volver al catálogo.',
    },
  ],
  next: [
    { label: 'Comparar fondos', to: '/fondos/comparar' },
    { label: 'Catálogo de fondos', to: '/fondos' },
  ],
})
