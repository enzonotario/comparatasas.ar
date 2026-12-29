import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/cuentas-billeteras/graficos',
  readyTarget: 'charts-rates',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Acá ves las cuentas y billeteras en gráficos.',
    },
    {
      id: 'rates',
      anim: 'point',
      highlight: 'charts-rates',
      text: 'El primero ordena la tasa nominal anual de mayor a menor, separando las tasas fijas de los fondos.',
    },
    {
      id: 'cap',
      anim: 'point',
      highlight: 'charts-cap',
      text: 'Este cruza la tasa con el tope, que es el monto hasta el que se aplica.',
    },
    {
      id: 'funds',
      anim: 'point',
      highlight: 'charts-funds',
      text: 'Más abajo comparás el tamaño de los fondos comunes de inversión.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: en los fondos, esa tasa lleva un rendimiento reciente a un valor anual, y lo que rindió antes no asegura lo que viene.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Volvé a la lista o mirá el catálogo de fondos.',
    },
  ],
  next: [
    { label: 'Cuentas y billeteras', to: '/cuentas-billeteras' },
    { label: 'Fondos comunes', to: '/fondos' },
  ],
})
