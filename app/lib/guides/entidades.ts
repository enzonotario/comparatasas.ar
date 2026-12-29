import { DEFAULT_GUIDE_VOICE, defineGuide } from '../guide/types'

export default defineGuide({
  route: '/entidades',
  readyTarget: 'entities-filters',
  voice: DEFAULT_GUIDE_VOICE,
  steps: [
    {
      id: 'hello',
      anim: 'wave',
      text: '¡Buenas! Acá están las entidades que comparamos.',
    },
    {
      id: 'filters',
      anim: 'point',
      highlight: 'entities-filters',
      text: 'Podés buscar por nombre, elegir el tipo de entidad o filtrar por los productos que ofrece.',
    },
    {
      id: 'list',
      anim: 'point',
      highlight: 'entities-list',
      text: 'En inversiones y financiación ves la mejor tasa de cada entidad. En servicios, si los ofrece.',
    },
    {
      id: 'detail',
      anim: 'point',
      highlight: 'entities-list',
      text: 'Tocá una entidad para ver todos sus productos juntos.',
    },
    {
      id: 'caveats',
      anim: 'talk',
      text: 'Tené en cuenta que la mejor tasa es la de una sola oferta, y puede tener condiciones propias.',
    },
    {
      id: 'next',
      anim: 'celebrate',
      text: '¿Seguimos? Mirá las cuentas remuneradas o los plazos fijos.',
    },
  ],
  next: [
    { label: 'Cuentas remuneradas', to: '/cuentas-billeteras' },
    { label: 'Plazos fijos', to: '/plazos-fijos' },
  ],
})
