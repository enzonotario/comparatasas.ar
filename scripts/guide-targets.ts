import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { GUIDE_ATTR } from '../app/lib/guide/markers'
import { resolveGuideRoute } from '../app/lib/guide/registry'
import type { Guide } from '../app/lib/guide/types'

export interface GuideMarkers {
  targets: Set<string>
  notes: Set<string>
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

const pascal = (name: string) =>
  name.replace(/(^|[-_])(\w)/g, (_, __, char: string) => char.toUpperCase())

/** Nuxt's auto-imported component names mapped to their files. */
function componentIndex(componentsDir: string): Map<string, string> {
  const index = new Map<string, string>()
  for (const file of vueFiles(componentsDir)) {
    const parts = relative(componentsDir, file)
      .replace(/(\.client|\.server)?\.vue$/, '')
      .split(sep)
      .map(pascal)
    const name = parts.pop()!
    const prefix = parts.join('')
    index.set(name.startsWith(prefix) ? name : prefix + name, file)
  }
  return index
}

export function findGuidePage(pagesDir: string, route: string): string | undefined {
  const path = resolveGuideRoute(route).replace(/^\/+|\/+$/g, '')
  return [join(pagesDir, `${path}.vue`), join(pagesDir, path, 'index.vue')].find((file) =>
    existsSync(file),
  )
}

function literals(expression: string): string[] {
  return [...expression.matchAll(/'([\w-]+)'|"([\w-]+)"/g)].map((m) => (m[1] ?? m[2])!)
}

function objectValues(body: string): string[] {
  return [...body.matchAll(/:\s*['"]([\w-]+)['"]/g)].map((m) => m[1]!)
}

/** Markers declared in one single-file component. */
export function collectGuideMarkers(source: string): GuideMarkers {
  const targets = new Set<string>()
  const notes = new Set<string>()
  const add = (set: Set<string>, values: string[]) => values.forEach((v) => set.add(v))

  for (const [attr, set] of [
    [GUIDE_ATTR.target, targets],
    ['guide-target', targets],
    [GUIDE_ATTR.note, notes],
  ] as const) {
    for (const [, bound, value] of source.matchAll(
      new RegExp(`(?:^|\\s)(:|v-bind:)?${attr}="([^"]*)"`, 'g'),
    )) {
      add(set, bound ? literals(value!) : [value!])
    }
    for (const [, value] of source.matchAll(
      new RegExp(`['"]${attr}['"]:\\s*['"]([\\w-]+)['"]`, 'g'),
    )) {
      set.add(value!)
    }
  }

  // Column maps passed as `:guide-columns`, inline or through a constant.
  for (const [, expression] of source.matchAll(/:guide-columns="([^"]*)"/g)) {
    const value = expression!.trim()
    if (value.startsWith('{')) {
      add(targets, objectValues(value))
      continue
    }
    if (!/^\w+$/.test(value)) continue
    const declaration = new RegExp(`const\\s+${value}\\s*(?::[^=]+)?=\\s*\\{([^}]*)\\}`).exec(
      source,
    )
    if (declaration) add(targets, objectValues(declaration[1]!))
  }
  return { targets, notes }
}

/** Markers declared by a page and every component it renders. */
export function collectPageMarkers(appDir: string, route: string): GuideMarkers | undefined {
  const page = findGuidePage(join(appDir, 'pages'), route)
  if (!page) return undefined
  const components = componentIndex(join(appDir, 'components'))
  const result: GuideMarkers = { targets: new Set(), notes: new Set() }
  const seen = new Set<string>()

  function visit(file: string) {
    if (seen.has(file)) return
    seen.add(file)
    const source = readFileSync(file, 'utf8')
    const markers = collectGuideMarkers(source)
    markers.targets.forEach((t) => result.targets.add(t))
    markers.notes.forEach((n) => result.notes.add(n))

    for (const [, alias, path] of source.matchAll(
      /import\s+(\w+)\s+from\s+['"]([^'"]+\.vue)['"]/g,
    )) {
      const resolved = path!.startsWith('~/')
        ? join(appDir, path!.slice(2))
        : join(dirname(file), path!)
      if (new RegExp(`<${alias}\\b`).test(source) && existsSync(resolved)) visit(resolved)
    }
    const template = source.slice(Math.max(0, source.indexOf('<template')))
    for (const [, tag] of template.matchAll(/<([A-Za-z][\w-]*)/g)) {
      const child = components.get(pascal(tag!.replace(/^Lazy(?=[A-Z])/, '')))
      if (child) visit(child)
    }
  }
  visit(page)
  return result
}

/** Highlight and live note targets a guide uses but its page never declares. */
export function missingGuideTargets(appDir: string, guide: Guide): string[] {
  const markers = collectPageMarkers(appDir, guide.route)
  if (!markers) return [`page ${guide.route}`]
  const missing: string[] = []
  if (guide.readyTarget && !markers.targets.has(guide.readyTarget)) {
    missing.push(`readyTarget ${guide.readyTarget}`)
  }
  for (const step of guide.steps) {
    if (step.highlight && !markers.targets.has(step.highlight)) {
      missing.push(`${step.id}: highlight ${step.highlight}`)
    }
    if (step.liveNote && !markers.notes.has(step.liveNote)) {
      missing.push(`${step.id}: liveNote ${step.liveNote}`)
    }
  }
  return missing
}
