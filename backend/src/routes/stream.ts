import type { AnyElysia } from 'elysia'
import type { StreamResult } from '../core/provider.interface'
import type { ProviderRegistry } from '../core/registry'
import { cache, makeCacheKey } from '../core/cache'

export function mountStreamRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/stream/:episodeId', async ({ params }) => {
    const provider = registry.get(params.provider)
    const episodeId = decodeEpisodeId(params.episodeId)
    const key = makeCacheKey(provider.config.id, 'stream', { episodeId })
    const cached = cache.get(key) as StreamResult | null
    if (cached) return cached

    const result = await provider.resolveStream(episodeId)
    cache.set(key, result, provider.config.ttl.stream)
    return result
  })
}

function decodeEpisodeId(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
