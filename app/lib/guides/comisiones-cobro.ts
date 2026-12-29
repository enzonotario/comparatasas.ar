import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/comisiones-cobro',
  readyTarget: 'fees-filters',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Acá ves cuánto cuesta cobrar una venta.',
    },
    {
      id: 'filters',
      anim: 'point',
      highlight: 'fees-filters',
      text: 'Podés filtrar por canal, por medio de pago y por cuándo se acredita la plata.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'fees-table',
      text: 'Cada opción muestra su comisión y el plazo en que recibís el dinero.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'simulator',
      text: 'Con el simulador cargás el monto de una venta y ves el costo y lo que te queda.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que algunas comisiones suman impuestos, y pueden existir costos fijos o condiciones extra.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las comisiones de los intermediarios de bolsa o las remesas.',
    },
  ],
  next: [
    { label: 'Comisiones de brokers', to: '/comisiones-brokers' },
    { label: 'Remesas', to: '/remesas' },
  ],
})
