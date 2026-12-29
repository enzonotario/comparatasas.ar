import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fondos/[nombre]/historico',
  readyTarget: 'history-period',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Esta es la historia de un fondo común de inversión.',
    },
    {
      id: 'period',
      anim: 'point',
      highlight: 'history-period',
      text: 'Arriba elegís el período que querés mirar.',
    },
    {
      id: 'chart',
      anim: 'point',
      highlight: 'history-chart',
      text: 'El gráfico muestra cómo evolucionó el fondo. Podés cambiar entre el valor de cada parte, el patrimonio o el retorno.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'history-table',
      text: 'Abajo tenés los mismos datos en una tabla, día por día.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: lo que pasó en este período no asegura lo que va a pasar después.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Podés comparar fondos o mirar el mercado.',
    },
  ],
  next: [
    { label: 'Comparar fondos', to: '/fondos/comparar' },
    { label: 'Mercado de fondos', to: '/fondos/mercado' },
  ],
})
