import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/plazos-fijos',
  readyTarget: 'rates-table',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { TNA: 'te enee áá', UVA: 'uva' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Soy el carpincho de Compara Tasas. Te explico esta página en menos de un minuto.',
    },
    {
      id: 'what-is',
      anim: 'talk',
      text: 'Un plazo fijo es simple: le dejás tu plata al banco por un tiempo, y al final te la devuelve con un interés que ya sabés de antemano.',
    },
    {
      id: 'table',
      anim: 'point',
      highlight: 'rates-table',
      text: 'Acá ves cuánto paga cada banco según el plazo: treinta días, sesenta, y así.',
    },
    {
      id: 'tna',
      anim: 'point',
      highlight: 'tna-30',
      liveNote: 'max-tna-30',
      text: 'El porcentaje es la TNA, la tasa nominal anual. Ojo: es la tasa por un año entero. En treinta días ganás más o menos una doceava parte.',
    },
    {
      id: 'simulator',
      anim: 'point',
      highlight: 'simulator',
      text: 'Con el simulador ponés cuánta plata tenés y por cuántos días, y te calculamos cuánto ganarías.',
    },
    {
      id: 'caveats',
      // The `think` clip reads like a wave, so this step talks instead.
      anim: 'talk',
      text: 'Tené en cuenta dos cosas. En el plazo fijo tradicional, la plata queda quieta hasta que vence. Y si los precios suben más que tu interés, perdés poder de compra.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Preferís tener la plata a mano? Mirá las cuentas remuneradas. ¿Te preocupa la inflación? Mirá los plazos fijos UVA.',
    },
  ],
  next: [
    { label: 'Cuentas remuneradas', to: '/cuentas-billeteras' },
    { label: 'Plazos fijos UVA', to: '/plazos-fijos/uva-pago-periodico' },
  ],
})
