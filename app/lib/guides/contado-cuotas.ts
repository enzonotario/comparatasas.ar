import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/contado-cuotas',
  readyTarget: 'installments-inputs',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Acá comparás pagar al contado o en cuotas.',
    },
    {
      id: 'inputs',
      anim: 'point',
      highlight: 'installments-inputs',
      text: 'Cargá el precio de contado, cuántas cuotas son y cuánto cuesta el plan.',
    },
    {
      id: 'summary',
      anim: 'point',
      highlight: 'installments-summary',
      text: 'El resumen trae las cuotas futuras a valor de hoy, usando la inflación esperada, y lo compara con el contado.',
    },
    {
      id: 'carry',
      anim: 'point',
      highlight: 'installments-carry',
      text: 'Más abajo podés simular que invertís esa plata y vas pagando las cuotas con ella.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: la inflación esperada es una estimación. Si la real es distinta, la cuenta cambia.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las cuentas remuneradas o los préstamos personales.',
    },
  ],
  next: [
    { label: 'Cuentas remuneradas', to: '/cuentas-billeteras' },
    { label: 'Préstamos personales', to: '/prestamos-personales' },
  ],
})
