import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/entidades/[slug]',
  readyTarget: 'entity-header',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Esta es la ficha de una entidad.',
    },
    {
      id: 'header',
      anim: 'point',
      highlight: 'entity-header',
      text: 'Arriba aparecen el nombre de la entidad y su tipo.',
    },
    {
      id: 'products',
      anim: 'point',
      highlight: 'entity-products',
      text: 'Los productos están agrupados por tema, con el dato que comparamos de cada uno.',
    },
    {
      id: 'compare',
      anim: 'point',
      highlight: 'entity-products',
      text: 'Desde cada grupo podés abrir la comparativa completa con las demás entidades.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que acá solo aparece lo que seguimos en el sitio, y que las condiciones pueden cambiar.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Volvé a todas las entidades o mirá las cuentas remuneradas.',
    },
  ],
  next: [
    { label: 'Todas las entidades', to: '/entidades' },
    { label: 'Cuentas remuneradas', to: '/cuentas-billeteras' },
  ],
})
