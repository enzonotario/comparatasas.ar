import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/usd',
  readyTarget: 'usd-accounts',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Acá ves opciones para que tus dólares rindan.',
    },
    {
      id: 'accounts',
      anim: 'point',
      highlight: 'usd-accounts',
      text: 'Arriba están las cuentas y billeteras que pagan un rendimiento por el saldo en dólares que dejás ahí.',
    },
    {
      id: 'withdraw',
      anim: 'point',
      highlight: 'usd-withdraw',
      text: 'En algunas billeteras ese saldo no se puede pasar a una cuenta bancaria en dólares.',
    },
    {
      id: 'funds',
      anim: 'point',
      highlight: 'usd-funds',
      text: 'Abajo hay fondos comunes de inversión en dólares, agrupados por riesgo. Su porcentaje lleva un rendimiento reciente a un valor anual.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: algunos de estos fondos tienen días en baja, y no todos tienen el mismo riesgo.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá los plazos fijos en dólares o los rendimientos cripto.',
    },
  ],
  next: [
    { label: 'Plazos fijos en dólares', to: '/usd/plazos-fijos' },
    { label: 'Rendimientos cripto', to: '/criptomonedas' },
  ],
})
