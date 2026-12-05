/** Rango de plazo para subtítulo de lista / tooltip. */
export function formatPlazoPrecancelable(
  plazoMinDias: number,
  plazoMaxDias: number | null,
): string {
  if (plazoMaxDias == null) return `Plazo mínimo: ${plazoMinDias} días`
  if (plazoMinDias === plazoMaxDias) return `Plazo: ${plazoMinDias} días`
  return `Plazo: ${plazoMinDias} a ${plazoMaxDias} días`
}

/** Etiqueta corta para selectores (p. ej. “365 d” / “180–370 d”). */
export function formatPlazoPrecancelableShort(
  plazoMinDias: number,
  plazoMaxDias: number | null,
): string {
  if (plazoMaxDias == null) return `${plazoMinDias}+ d`
  if (plazoMinDias === plazoMaxDias) return `${plazoMinDias} d`
  return `${plazoMinDias}–${plazoMaxDias} d`
}

export function matchesPlazoPrecancelableDays(
  item: { plazoMinDias: number; plazoMaxDias: number | null },
  days: number,
): boolean {
  if (days < item.plazoMinDias) return false
  if (item.plazoMaxDias != null && days > item.plazoMaxDias) return false
  return true
}
