import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/cauciones',
  readyTarget: 'cauciones-table',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { LECAPs: 'lecaps' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Vamos con las cauciones.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'En una caución prestás plata por poco tiempo en el mercado. Quien la recibe deja títulos en garantía y te paga un interés.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'cauciones-table',
      text: 'Para cada plazo ves la tasa de mercado y la neta, que descuenta la comisión del intermediario.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'cauciones-simulator',
      text: 'Más abajo cargás un monto y estimás la ganancia neta de cada plazo.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que cobrás al vencimiento. Y la tasa cambia durante el día, así que la tuya puede ser otra.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las comisiones o las LECAPs.',
    },
  ],
  next: [
    { label: 'Comisiones de brokers', to: '/comisiones-brokers' },
    { label: 'LECAPs', to: '/lecaps' },
  ],
})
