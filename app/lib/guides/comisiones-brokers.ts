import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/comisiones-brokers',
  readyTarget: 'brokers-filters',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { LECAPs: 'lecaps' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Acá están las comisiones de los intermediarios de bolsa.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Son lo que te cobra cada entidad por operar en el mercado de capitales.',
    },
    {
      id: 'filters',
      anim: 'point',
      highlight: 'brokers-filters',
      text: 'Arriba elegís el producto que querés operar.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'brokers-table',
      text: 'La lista va de la comisión más baja a la más alta, y muestra si hay un mínimo o una membresía.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: los impuestos, los mínimos y los cargos del mercado pueden subir el costo final. Revisá el tarifario oficial.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las cauciones o las LECAPs.',
    },
  ],
  next: [
    { label: 'Cauciones', to: '/cauciones' },
    { label: 'LECAPs', to: '/lecaps' },
  ],
})
