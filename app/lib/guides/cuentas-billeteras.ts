import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/cuentas-billeteras',
  readyTarget: 'accounts-list',
  voice: DEFAULT_GUIDE_VOICE,
  pronunciations: { TNA: 'te enee áá' },
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Soy el carpincho de Compara Tasas. Acá ves cuentas y billeteras que te pagan intereses por la plata que dejás ahí.',
    },
    {
      id: 'accounts',
      anim: 'point',
      highlight: 'accounts-list',
      liveNote: 'max-tna-accounts',
      text: 'Arriba están las que tienen tasa fija. El porcentaje es la TNA, la tasa nominal anual: lo que pagarían en un año.',
    },
    {
      id: 'conditions',
      anim: 'point',
      highlight: 'accounts-list',
      text: 'Algunas tienen un límite: la tasa rinde hasta cierto monto. Y las que piden requisitos llevan un cartel de condiciones especiales.',
    },
    {
      id: 'criptopesos',
      anim: 'point',
      highlight: 'criptopesos',
      text: 'Más abajo aparecen los criptopesos: monedas digitales que buscan valer lo mismo que un peso.',
    },
    {
      id: 'variable',
      anim: 'point',
      highlight: 'variable-funds',
      text: 'Después vienen los fondos comunes de inversión, que invierten la plata de muchas personas. Su rendimiento es variable y están agrupados por riesgo.',
    },
    {
      id: 'caveats',
      // The `think` clip reads like a wave, so this step talks instead.
      anim: 'talk',
      highlight: 'disclaimer',
      text: 'Ojo: lo que rindió antes no asegura lo que va a rendir. Y los números pueden no coincidir con los de tu app, por topes o fechas distintas.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá el catálogo completo de fondos o compará plazos fijos.',
    },
  ],
  next: [
    { label: 'Fondos comunes de inversión', to: '/fondos' },
    { label: 'Plazos fijos', to: '/plazos-fijos' },
  ],
})
