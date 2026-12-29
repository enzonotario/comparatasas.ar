/** Name of the lazy chunk holding three.js and the mascot scene. */
export const GUIDE_CHUNK_NAME = 'guide-3d'

export function isGuideChunkUrl(url: string): boolean {
  return url.includes(`_nuxt/${GUIDE_CHUNK_NAME}-`)
}

// Mascot modules must not import shared runtime modules: the chunk group
// would pull those in and load the 3D chunk eagerly.
function isGuideModule(id: string): boolean {
  return (
    /[\\/]node_modules[\\/]three[\\/]/.test(id) || /[\\/]app[\\/]lib[\\/]guide[\\/]mascot-/.test(id)
  )
}

/** Keep Nuxt from hinting the 3D chunk: it must load only after the rest of the page. */
export function disableGuideChunkHints(
  manifest: Record<string, { file: string; prefetch?: boolean; preload?: boolean }>,
) {
  for (const chunk of Object.values(manifest)) {
    if (!chunk.file.startsWith(`${GUIDE_CHUNK_NAME}-`)) continue
    chunk.prefetch = false
    chunk.preload = false
  }
}

type ChunkFileNames = string | ((chunk: { name: string }) => string)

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
      chunkFileNames: (chunk: { name: string }) =>
        chunk.name === GUIDE_CHUNK_NAME
          ? `_nuxt/${GUIDE_CHUNK_NAME}-[hash].js`
          : typeof upstream === 'function'
            ? upstream(chunk)
            : upstream,
    }
  },
}
