import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/creditos-hipotecarios-uva/simulador',
  readyTarget: 'mortgage-inputs',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Qué tal! Vamos a simular las cuotas de un crédito UVA.',
    },
    {
      id: 'inputs',
      anim: 'point',
      highlight: 'mortgage-inputs',
      text: 'Arriba cargás el valor de la propiedad en dólares, qué parte te prestan y por cuántos años.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'mortgage-table',
      text: 'La tabla proyecta la cuota en pesos de cada banco, mes a mes.',
    },
    {
      id: 'inflation',
      anim: 'point',
      highlight: 'mortgage-table',
      text: 'En la columna de inflación podés cambiar el porcentaje de cada mes y ver cómo se mueve la cuota.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: es una proyección. Si la inflación real es mayor, las cuotas en pesos van a ser más altas.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las tasas o la UVA frente al dólar.',
    },
  ],
  next: [
    { label: 'Tasas', to: '/creditos-hipotecarios-uva' },
    { label: 'UVA vs dólar', to: '/creditos-hipotecarios-uva/uva-dolar' },
  ],
})
