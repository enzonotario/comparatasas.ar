import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/datos-abiertos',
  readyTarget: 'open-summary',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Hola! Estos son los datos abiertos del sitio.',
    },
    {
      id: 'summary',
      anim: 'point',
      highlight: 'open-summary',
      text: 'El resumen muestra cuánta gente nos visita y cuántos clics salen hacia los proveedores. Arriba elegís el período.',
    },
    {
      id: 'clicks',
      anim: 'point',
      highlight: 'open-clicks',
      text: 'Más abajo ves esos clics por día, por sección y por proveedor.',
    },
    {
      id: 'files',
      anim: 'point',
      highlight: 'open-files',
      text: 'Al final podés descargar los datos en archivos públicos.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Ojo: un clic no es una cuenta abierta ni una inversión. Y el último día puede estar incompleto.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las entidades o cómo calculamos las tasas.',
    },
  ],
  next: [
    { label: 'Entidades', to: '/entidades' },
    { label: 'Metodología', to: '/metodologia' },
  ],
})
