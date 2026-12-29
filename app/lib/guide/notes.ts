/** Highest positive rate among the given percentages, or undefined without data. */
export function maxGuideRate(rates: Iterable<number | null | undefined>): number | undefined {
  let max: number | undefined
  for (const rate of rates) {
    if (rate == null || !Number.isFinite(rate) || rate <= 0) continue
    if (max === undefined || rate > max) max = rate
  }
  return max
}

/** Live note naming the highest rate, or undefined when there is none. */
export function maxRateNote(
  rates: Iterable<number | null | undefined>,
  label: string,
): string | undefined {
  const max = maxGuideRate(rates)
  return max === undefined ? undefined : `${label} ${max.toFixed(2)}%.`
}
