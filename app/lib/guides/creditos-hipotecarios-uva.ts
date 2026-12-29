import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/creditos-hipotecarios-uva',
  readyTarget: 'mortgage-list',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Acá están los créditos hipotecarios UVA.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Son préstamos para la vivienda. La UVA es una unidad que se ajusta con la inflación, y con ella se mueven la cuota y la deuda.',
    },
    {
      id: 'list',
      anim: 'point',
      highlight: 'mortgage-list',
      text: 'Cada banco cobra una tasa anual que se suma a ese ajuste. También ves el plazo y cuánto financia.',
    },
    {
      id: 'chart',
      anim: 'point',
      highlight: 'mortgage-chart',
      text: 'El gráfico ordena esas tasas de menor a mayor.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: si la inflación es alta, la deuda en pesos crece. Y la cuota pesa más si tu sueldo no acompaña.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Probá el simulador o compará la UVA con el dólar.',
    },
  ],
  next: [
    { label: 'Simulador', to: '/creditos-hipotecarios-uva/simulador' },
    { label: 'UVA vs dólar', to: '/creditos-hipotecarios-uva/uva-dolar' },
  ],
})
