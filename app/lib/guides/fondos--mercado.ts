import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fondos/mercado',
  readyTarget: 'market-summary',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Este es el panorama del mercado de fondos comunes de inversión.',
    },
    {
      id: 'summary',
      anim: 'point',
      highlight: 'market-summary',
      text: 'Arriba ves la plata total que manejan los fondos y cuántos hay.',
    },
    {
      id: 'types',
      anim: 'point',
      highlight: 'market-types',
      text: 'Acá se reparte esa plata según el tipo de fondo.',
    },
    {
      id: 'returns',
      anim: 'point',
      highlight: 'market-returns',
      text: 'Más abajo hay un promedio de rendimientos por tipo, donde pesan más los fondos grandes.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que la historia del mercado no cubre todos los fondos en fechas viejas, y que lo pasado no asegura lo que viene.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Podés comparar fondos lado a lado o volver al catálogo.',
    },
  ],
  next: [
    { label: 'Comparar fondos', to: '/fondos/comparar' },
    { label: 'Catálogo de fondos', to: '/fondos' },
  ],
})
