import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fondos',
  readyTarget: 'funds-table',
  hiddenForQuery: { vista: ['administradoras', 'depositarias'] },
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { TNA: 'te enee áá' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Este es el catálogo de fondos comunes de inversión.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Un fondo junta plata de muchas personas. Una administradora la invierte, y vos tenés una parte, que se llama cuotaparte.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'funds-table',
      text: 'En la tabla ves cada fondo, su tipo y su patrimonio, que es la plata que maneja. Tocá una fila para desplegar sus clases o abrir el detalle.',
    },
    {
      id: 'returns',
      anim: 'point',
      highlight: 'funds-returns',
      liveNote: 'avg-tna-funds',
      text: 'La columna de treinta días muestra cuánto rindió en ese tiempo. La TNA estimada lleva un rendimiento reciente a un valor anual.',
    },
    {
      id: 'filters',
      anim: 'point',
      highlight: 'funds-toolbar',
      text: 'Arriba podés buscar por nombre. En Filtros elegís tipo, moneda u horizonte, que es el plazo pensado para el fondo.',
    },
    {
      id: 'caveats',
      // The `think` clip reads like a wave, so this step talks instead.
      anim: 'talk',
      text: 'Recordá que estos rendimientos son del pasado y no aseguran los que vienen. Tampoco todos los fondos tienen el mismo riesgo.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Podés comparar fondos lado a lado o mirar el panorama del mercado.',
    },
  ],
  next: [
    { label: 'Comparar fondos', to: '/fondos/comparar' },
    { label: 'Mercado de fondos', to: '/fondos/mercado' },
  ],
})
