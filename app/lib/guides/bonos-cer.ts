import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/bonos-cer',
  readyTarget: 'cer-table',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { UVA: 'uva', CER: 'ser', LECAPs: 'lecaps' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Te presento los bonos CER.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Son deuda en pesos del Estado. Sus pagos se ajustan con el CER, un índice que sigue a la inflación.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'cer-table',
      text: 'En la lista ves el precio, el vencimiento y la tasa interna de retorno, que es el rendimiento anual que surge de ese precio.',
    },
    {
      id: 'curve',
      anim: 'point',
      highlight: 'cer-curve',
      text: 'El gráfico compara ese rendimiento según cuántos días faltan para el vencimiento.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: el precio sube y baja, así que vender antes puede darte una pérdida. Además, el CER refleja la inflación con demora.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las LECAPs o el plazo fijo UVA.',
    },
  ],
  next: [
    { label: 'LECAPs', to: '/lecaps' },
    { label: 'Plazo fijo UVA', to: '/plazos-fijos/uva-precancelable' },
  ],
})
