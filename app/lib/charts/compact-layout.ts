import { PROVIDER_LOGO_GAP, PROVIDER_LOGO_SIZE } from './provider-logos'

/** Por debajo de este ancho los nombres en el eje le sacan el lugar al gráfico. */
export const COMPACT_CHART_MAX_WIDTH = 480

/** Alto de cada renglón: un ítem ocupa dos, uno para el nombre y otro para la barra. */
export const COMPACT_RANK_SLOT_HEIGHT = 19

export const COMPACT_LOGO_DX = PROVIDER_LOGO_SIZE + PROVIDER_LOGO_GAP

/** Ancho promedio de un carácter en negrita de 11px. Estimado con margen. */
const LABEL_CHAR_WIDTH = 6.3

export interface CompactRankLabel {
  id: string
  text: string
  header: boolean
  dx: number
}

/** Pasa los nombres del eje a renglones propios, arriba de cada barra. */
export function compactRankLayout(model: {
  domain: readonly string[]
  tickLabel: ReadonlyMap<string, string>
  headerIds: ReadonlySet<string>
  logos: ReadonlyMap<string, string>
}): { domain: string[]; labels: CompactRankLabel[] } {
  const domain: string[] = []
  const labels: CompactRankLabel[] = []

  for (const id of model.domain) {
    const text = model.tickLabel.get(id) ?? id
    if (model.headerIds.has(id)) {
      if (domain.length > 0) domain.push(`space:${id}`)
      domain.push(id)
      labels.push({ id, text, header: true, dx: 0 })
      continue
    }
    const labelId = `label:${id}`
    domain.push(labelId, id)
    labels.push({
      id: labelId,
      text,
      header: false,
      dx: model.logos.has(text) ? COMPACT_LOGO_DX : 0,
    })
  }

  return { domain, labels }
}

/**
 * Dominio y marcas para un eje X logarítmico angosto.
 * Con `unlimited`, reserva una posición a la derecha para los ítems sin tope.
 */
export function compactLogAxis(
  values: readonly number[],
  { unlimited = false, maxTicks = 4 }: { unlimited?: boolean; maxTicks?: number } = {},
): { domain: [number, number]; ticks: number[]; unlimitedValue: number | null } {
  const logs = values
    .filter((value) => Number.isFinite(value) && value > 0)
    .map((value) => Math.log10(value))
  const fallback = logs.length === 0 ? [6] : logs
  let min = Math.min(...fallback)
  let max = Math.max(...fallback)
  if (max - min < 1) {
    const middle = (min + max) / 2
    min = middle - 0.5
    max = middle + 0.5
  }

  const span = max - min
  const unlimitedLog = unlimited ? max + span * 0.3 : null
  const pad = span * 0.06
  const domain: [number, number] = [10 ** (min - pad), 10 ** ((unlimitedLog ?? max) + pad)]

  const powers: number[] = []
  for (let exponent = Math.ceil(min - pad); exponent <= max + pad; exponent++) {
    powers.push(10 ** exponent)
  }
  const available = Math.max(1, maxTicks - (unlimited ? 1 : 0))
  const step = Math.ceil(powers.length / available)
  const ticks = powers.filter((_, index) => index % step === 0)
  if (unlimitedLog != null) ticks.push(10 ** unlimitedLog)

  return {
    domain,
    ticks,
    unlimitedValue: unlimitedLog == null ? null : 10 ** unlimitedLog,
  }
}

/**
 * Ubica una etiqueta (logo + texto) centrada en su punto, sin salir del área del gráfico.
 * Devuelve el corrimiento del texto, anclado al inicio, y lo recorta si no entra.
 */
export function compactPointLabel({
  name,
  suffix,
  value,
  domain,
  plotWidth,
  hasLogo,
}: {
  name: string
  suffix: string
  value: number
  domain: readonly [number, number]
  plotWidth: number
  hasLogo: boolean
}): { text: string; dx: number } {
  const logoWidth = hasLogo ? COMPACT_LOGO_DX : 0
  const maxChars = Math.max(1, Math.floor((plotWidth - logoWidth) / LABEL_CHAR_WIDTH))
  const nameChars = Math.max(1, maxChars - suffix.length - 1)
  const shortName = name.length > nameChars ? `${name.slice(0, nameChars - 1).trimEnd()}…` : name
  const text = `${shortName} ${suffix}`

  const width = logoWidth + text.length * LABEL_CHAR_WIDTH
  const low = Math.log10(domain[0])
  const position = ((Math.log10(value) - low) / (Math.log10(domain[1]) - low)) * plotWidth
  const start = Math.min(Math.max(position - width / 2, 0), Math.max(plotWidth - width, 0))

  return { text, dx: start - position + logoWidth }
}

export const COMPACT_SCATTER_MARGIN = { top: 32, right: 12, bottom: 48, left: 44 }

interface CompactScatterRow {
  name: string
  x: number
  y: number
  /** `false` ubica el punto en la posición reservada para los ítems sin tope. */
  hasLimit?: boolean
}

/** Resuelve posiciones, etiquetas de un renglón y eje para una dispersión angosta. */
export function compactScatterLayout<TRow extends CompactScatterRow>(
  rows: readonly TRow[],
  { width, logos }: { width: number; logos: ReadonlyMap<string, string> },
) {
  const plotWidth = Math.max(1, width - COMPACT_SCATTER_MARGIN.left - COMPACT_SCATTER_MARGIN.right)
  const limited = rows.filter((row) => row.hasLimit !== false)
  const axis = compactLogAxis(
    limited.map((row) => row.x),
    {
      unlimited: limited.length < rows.length,
      maxTicks: Math.max(2, Math.floor(plotWidth / 70)),
    },
  )
  const labelLogos = new Map<string, string>()

  const points = rows.map((row) => {
    const plotX = row.hasLimit === false && axis.unlimitedValue ? axis.unlimitedValue : row.x
    const logo = logos.get(row.name)
    const label = compactPointLabel({
      name: row.name,
      suffix: `${row.y.toFixed(1)}%`,
      value: plotX,
      domain: axis.domain,
      plotWidth,
      hasLogo: logo != null,
    })
    if (logo) labelLogos.set(label.text, logo)
    return { ...row, plotX, label: label.text, labelDx: label.dx }
  })

  return { axis, points, logos: labelLogos }
}
