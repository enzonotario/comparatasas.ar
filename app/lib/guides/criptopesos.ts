import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/criptopesos',
  readyTarget: 'criptopesos-list',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Te cuento qué son los criptopesos.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Son monedas digitales que buscan valer lo mismo que un peso argentino.',
    },
    {
      id: 'list',
      anim: 'point',
      highlight: 'criptopesos-list',
      liveNote: 'max-tna-criptopesos',
      text: 'En la lista ves cada plataforma, su moneda y la tasa anual que ofrece por tenerlas ahí.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'simulator',
      text: 'Con el simulador podés estimar cuánto rendiría un monto en cierta cantidad de días.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: no los emite el Banco Central. Incluso las monedas digitales estables pueden mover su precio, y una falla de la plataforma puede dejarte sin acceso.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá otras criptomonedas o las cuentas remuneradas.',
    },
  ],
  next: [
    { label: 'Criptomonedas', to: '/criptomonedas' },
    { label: 'Cuentas remuneradas', to: '/cuentas-billeteras' },
  ],
})
