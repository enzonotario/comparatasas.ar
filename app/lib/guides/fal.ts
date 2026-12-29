import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/fal',
  readyTarget: 'fal-simulator',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Este es el Fondo de Asistencia Laboral.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Es un fondo donde los empleadores privados aportan para ayudar a pagar ciertas indemnizaciones laborales.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'fal-simulator',
      text: 'El simulador estima cuánto se aporta según el tipo de empresa, los empleados y el sueldo.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'fal-table',
      text: 'La lista compara la comisión anual de cada entidad y el tipo de inversión que usa.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: la simulación solo suma aportes, sin rendimiento. Y ese dinero se invierte, así que tiene riesgos.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá los fondos comunes o las entidades.',
    },
  ],
  next: [
    { label: 'Fondos comunes', to: '/fondos' },
    { label: 'Entidades', to: '/entidades' },
  ],
})
