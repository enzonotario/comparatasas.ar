import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/prestamos-personales',
  readyTarget: 'loans-list',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Pasá! Acá ves préstamos personales.',
    },
    {
      id: 'list',
      anim: 'point',
      highlight: 'loans-list',
      text: 'Cada oferta muestra su costo financiero total: un porcentaje anual que suma intereses, impuestos y otros cargos.',
    },
    {
      id: 'terms',
      anim: 'point',
      highlight: 'loans-list',
      text: 'La tasa puede cambiar según el plazo, y algunas ofertas son solo para clientes.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'loans-simulator',
      text: 'Con el simulador cargás monto y plazo, y estimás la cuota y el total a pagar.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: son tasas de referencia y el banco tiene que aprobarte. La cuota te compromete durante todo el plazo.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá los techos del Banco Central o compará contado y cuotas.',
    },
  ],
  next: [
    { label: 'Techos del BCRA', to: '/prestamos-personales/bcra' },
    { label: 'Contado o cuotas', to: '/contado-cuotas' },
  ],
})
