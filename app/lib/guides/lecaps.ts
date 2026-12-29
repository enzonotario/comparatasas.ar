import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/lecaps',
  readyTarget: 'lecaps-controls',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { CER: 'ser', LECAP: 'lecap', LECAPs: 'lecaps' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Acá están las LECAPs y los bonos parecidos a ellas.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Una LECAP es una deuda de corto plazo del Tesoro Nacional. Suma intereses y paga al vencimiento.',
    },
    {
      id: 'controls',
      anim: 'point',
      highlight: 'lecaps-controls',
      text: 'Arriba cargás un monto y elegís el intermediario, para descontar su comisión.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'lecaps-table',
      text: 'La tabla muestra la ganancia hasta el vencimiento y la tasa anual neta, ya sin esa comisión.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: si vendés antes del vencimiento, el precio puede haber bajado. Y el pago depende de que el Estado cumpla.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá los bonos CER o las cauciones.',
    },
  ],
  next: [
    { label: 'Bonos CER', to: '/bonos-cer' },
    { label: 'Cauciones', to: '/cauciones' },
  ],
})
