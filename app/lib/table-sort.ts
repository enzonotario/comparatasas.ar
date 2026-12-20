export type TableSortState = false | 'asc' | 'desc'

/**
 * Dirección del próximo `column.toggleSorting(desc)` de TanStack Table.
 *
 * El primer clic usa `firstDesc`: `true` para columnas donde conviene ver
 * primero el valor más alto (tasas, rendimientos, patrimonio) y `false` para
 * las que se leen de menor a mayor (nombres, costos, plazos). Los clics
 * siguientes invierten el orden actual.
 */
export function nextTableSortDesc(isSorted: TableSortState, firstDesc = false): boolean {
  if (isSorted === false) return firstDesc
  return isSorted === 'asc'
}
