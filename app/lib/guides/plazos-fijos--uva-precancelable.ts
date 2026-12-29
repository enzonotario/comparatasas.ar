import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/plazos-fijos/uva-precancelable',
  readyTarget: 'uva-pre-list',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { TNA: 'te enee áá', UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Acá estoy otra vez! Vamos con el plazo fijo UVA precancelable.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Dejás pesos en el banco y se ajustan con la UVA, una unidad que sigue a la inflación. Encima, suma un interés extra.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'uva-pre-list',
      liveNote: 'max-tna-uva-pre',
      text: 'Cada fila es un tramo de plazo. El porcentaje es la TNA, la tasa nominal anual, que se suma a la UVA si llegás al final.',
    },
    {
      id: 'early',
      anim: 'point',
      highlight: 'uva-pre-list',
      text: 'Precancelar es retirar antes. Se puede desde un plazo mínimo, pero ahí no cobrás la UVA, sino otra tasa, que ves en un cartel aparte.',
    },
    {
      id: 'history',
      anim: 'point',
      highlight: 'uva-pre-history',
      text: 'Este gráfico simula, con valores pasados de la UVA, cuánto habría dado esperar al final o retirar antes.',
    },
    {
      id: 'caveats',
      // The `think` clip reads like a wave, so this step talks instead.
      anim: 'talk',
      text: 'Esa simulación es orientativa. Antes de contratar, revisá con el banco el plazo mínimo, el aviso, los montos y el canal.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Querés comparar? Mirá el UVA con pago periódico o el plazo fijo tradicional.',
    },
  ],
  next: [
    { label: 'UVA con pago periódico', to: '/plazos-fijos/uva-pago-periodico' },
    { label: 'Plazo fijo tradicional', to: '/plazos-fijos' },
  ],
})
