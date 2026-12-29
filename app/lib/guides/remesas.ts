import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/remesas',
  readyTarget: 'remesas-filters',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Acá comparás plataformas para cobrar del exterior.',
    },
    {
      id: 'filters',
      anim: 'point',
      highlight: 'remesas-filters',
      text: 'Podés filtrar por moneda, por si te dan una cuenta propia o por cómo recibís los pagos.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'remesas-table',
      text: 'Para cada plataforma ves cuánto cobra por recibir pagos y por retirar en pesos.',
    },
    {
      id: 'spread',
      anim: 'point',
      highlight: 'remesas-table',
      text: 'También ves la diferencia entre el precio de compra y el de venta del cambio.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que algunas plataformas tienen aclaraciones en el detalle de cada dato.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las opciones en dólares o las comisiones de cobro.',
    },
  ],
  next: [
    { label: 'Inversiones en dólares', to: '/usd' },
    { label: 'Comisiones de cobro', to: '/comisiones-cobro' },
  ],
})
