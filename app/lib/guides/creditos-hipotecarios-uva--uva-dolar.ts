import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/creditos-hipotecarios-uva/uva-dolar',
  readyTarget: 'uva-dollar-type',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Acá comparamos la UVA con el dólar.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'La UVA es la unidad que ajusta estos créditos con la inflación. El número dice cuántas UVA compra un dólar.',
    },
    {
      id: 'dollar',
      anim: 'point',
      highlight: 'uva-dollar-type',
      text: 'Podés elegir qué tipo de dólar usar para la cuenta.',
    },
    {
      id: 'chart',
      anim: 'point',
      highlight: 'uva-dollar-chart',
      text: 'El gráfico muestra cómo cambió esa relación y la compara con su promedio histórico.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: esto mira solo ese promedio. Deja afuera muchos factores del mercado y de tu situación.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las tasas o probá el simulador.',
    },
  ],
  next: [
    { label: 'Tasas', to: '/creditos-hipotecarios-uva' },
    { label: 'Simulador', to: '/creditos-hipotecarios-uva/simulador' },
  ],
})
