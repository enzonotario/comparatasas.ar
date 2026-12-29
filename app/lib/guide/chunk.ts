/** Name of the lazy chunk holding three.js and the mascot scene. */
export const GUIDE_CHUNK_NAME = 'guide-3d'

/** Prefix of the lazy chunks holding each page's guide and timeline. */
export const GUIDE_DATA_CHUNK_PREFIX = 'guide-data'

export function isGuideChunkUrl(url: string): boolean {
  return (
    url.includes(`_nuxt/${GUIDE_CHUNK_NAME}-`) || url.includes(`_nuxt/${GUIDE_DATA_CHUNK_PREFIX}-`)
  )
}

function isGuideDataModule(id: string): boolean {
  return /[\\/]app[\\/]lib[\\/](?:guides[\\/][^\\/]+\.ts|guide[\\/]voice[\\/][^\\/]+\.json)$/.test(
    id,
  )
}

// Mascot modules must not import shared runtime modules: the chunk group
// would pull those in and load the 3D chunk eagerly.
function isGuideModule(id: string): boolean {
  return (
    /[\\/]node_modules[\\/]three[\\/]/.test(id) || /[\\/]app[\\/]lib[\\/]guide[\\/]mascot-/.test(id)
  )
}

/** Keep Nuxt from hinting the 3D and guide data chunks: they load on demand. */
export function disableGuideChunkHints(
  manifest: Record<string, { file: string; prefetch?: boolean; preload?: boolean }>,
) {
  for (const chunk of Object.values(manifest)) {
    if (!isGuideChunkUrl(`_nuxt/${chunk.file}`)) continue
    chunk.prefetch = false
    chunk.preload = false
  }
}

interface ChunkLike {
  name: string
  facadeModuleId?: string | null
}

type ChunkFileNames = string | ((chunk: ChunkLike) => string)

interface OutputOptionsLike {
  chunkFileNames?: ChunkFileNames
  codeSplitting?: boolean | { groups?: unknown[] }
}

/**
 * Build plugin that bundles the mascot scene and three.js into one named
 * async chunk, so the PWA precache can exclude it.
 */
export const guideChunkPlugin = {
  name: 'page-guide-chunk',
  // Runs after `nuxt:client-chunks`, keeping Nuxt's own chunk groups.
  enforce: 'post' as const,
  apply: 'build' as const,
  applyToEnvironment: (environment: { name: string }) => environment.name === 'client',
  outputOptions<T extends OutputOptionsLike>(options: T) {
    const upstream = options.chunkFileNames ?? '_nuxt/[hash].js'
    const splitting = typeof options.codeSplitting === 'object' ? options.codeSplitting : {}
    return {
      ...options,
      codeSplitting: {
        ...splitting,
        groups: [
          { name: GUIDE_CHUNK_NAME, priority: 10, test: isGuideModule },
          ...(splitting.groups ?? []),
        ],
      },
      chunkFileNames: (chunk: ChunkLike) =>
        chunk.name === GUIDE_CHUNK_NAME
          ? `_nuxt/${GUIDE_CHUNK_NAME}-[hash].js`
          : chunk.facadeModuleId && isGuideDataModule(chunk.facadeModuleId)
            ? `_nuxt/${GUIDE_DATA_CHUNK_PREFIX}-[hash].js`
            : typeof upstream === 'function'
              ? upstream(chunk)
              : upstream,
    }
  },
}
