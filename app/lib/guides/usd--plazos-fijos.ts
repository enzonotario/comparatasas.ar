import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/usd/plazos-fijos',
  readyTarget: 'usd-rates',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Vamos con los plazos fijos en dólares.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Depositás dólares en el banco por un tiempo acordado, y el banco te paga un interés fijo en dólares.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'usd-rates',
      liveNote: 'max-tna-usd',
      text: 'La tabla muestra, por banco y por plazo, la tasa nominal anual: lo que pagaría en un año entero.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'simulator',
      text: 'Con el simulador elegís monto y plazo, y calculamos cuánto ganarías.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que los dólares quedan depositados hasta el vencimiento. Y confirmá la tasa con el banco antes de contratar.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá otras opciones en dólares o el plazo fijo en pesos.',
    },
  ],
  next: [
    { label: 'Inversiones en dólares', to: '/usd' },
    { label: 'Plazos fijos en pesos', to: '/plazos-fijos' },
  ],
})
