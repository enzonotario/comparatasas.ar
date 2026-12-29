import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/criptomonedas',
  readyTarget: 'crypto-yields',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Acá están los rendimientos de criptomonedas.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Algunas plataformas pagan un rendimiento por dejar tus criptomonedas con ellas.',
    },
    {
      id: 'yields',
      anim: 'point',
      highlight: 'crypto-yields',
      text: 'Acá ves cuánto ofrece cada plataforma por cada moneda.',
    },
    {
      id: 'apy',
      anim: 'point',
      highlight: 'crypto-yields',
      text: 'El porcentaje es un rendimiento anual que supone que reinvertís lo que ganás.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: el precio de las criptomonedas puede caer fuerte y hacerte perder plata. Además, las tasas cambian seguido.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá los criptopesos o las opciones en dólares.',
    },
  ],
  next: [
    { label: 'Criptopesos', to: '/criptopesos' },
    { label: 'Inversiones en dólares', to: '/usd' },
  ],
})
