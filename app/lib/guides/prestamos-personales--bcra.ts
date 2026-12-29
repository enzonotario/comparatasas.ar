import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/prestamos-personales/bcra',
  readyTarget: 'bcra-list',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Estos son los techos de los préstamos personales.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Son los valores máximos que cada entidad le informa al Banco Central por producto.',
    },
    {
      id: 'list',
      anim: 'point',
      highlight: 'bcra-list',
      text: 'Ves el costo financiero total máximo, que suma intereses y cargos, y la tasa efectiva anual máxima.',
    },
    {
      id: 'view',
      anim: 'point',
      highlight: 'bcra-view',
      text: 'Arriba podés pasar de la lista a una tabla.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que son topes de referencia, no la tasa que te ofrecen. Lo que pagues depende de tu aprobación.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Volvé a las tasas publicadas o compará contado y cuotas.',
    },
  ],
  next: [
    { label: 'Tasas por plazo', to: '/prestamos-personales' },
    { label: 'Contado o cuotas', to: '/contado-cuotas' },
  ],
})
