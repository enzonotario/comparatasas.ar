import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/plazos-fijos/uva-pago-periodico',
  readyTarget: 'uva-periodic-list',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { TNA: 'te enee áá', UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Hoy te cuento sobre el plazo fijo UVA con pago periódico.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Tu depósito se ajusta con la UVA, que sigue a la inflación oficial, y suma un interés extra. Acá los intereses se cobran cada treinta días.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'uva-periodic-list',
      liveNote: 'max-tna-uva-periodic',
      text: 'Cada fila es un rango de días de un banco. El porcentaje es la TNA, la tasa nominal anual, que se suma a la UVA.',
    },
    {
      id: 'chart',
      anim: 'point',
      highlight: 'uva-periodic-chart',
      text: 'En este gráfico ves cómo se ubica esa tasa según la cantidad de días del plazo.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'simulator',
      text: 'Con el simulador ponés un monto y una cantidad de días. Las filas que no entran en ese plazo quedan marcadas fuera de rango.',
    },
    {
      id: 'caveats',
      // The `think` clip reads like a wave, so this step talks instead.
      anim: 'talk',
      text: 'Tené en cuenta que la simulación calcula solo el interés extra, sin el ajuste de la UVA. Tomala como una referencia.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Querés ver otras opciones? Mirá el UVA precancelable o el plazo fijo tradicional.',
    },
  ],
  next: [
    { label: 'UVA precancelable', to: '/plazos-fijos/uva-precancelable' },
    { label: 'Plazo fijo tradicional', to: '/plazos-fijos' },
  ],
})
