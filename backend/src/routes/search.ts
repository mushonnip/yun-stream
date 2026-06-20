import type { AnyElysia } from 'elysia'
import type { SearchResult } from '../core/provider.interface'
import type { ProviderRegistry } from '../core/registry'
import { cache, makeCacheKey } from '../core/cache'

export function mountSearchRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/search', async ({ params, query, set }) => {
    const q = query.q?.trim()
    if (!q) {
      set.status = 400
      return { error: 'bad_request', message: 'q query parameter is required' }
    }

    const provider = registry.get(params.provider)
    const genre = normalizeOptional(query.genre)
    const key = makeCacheKey(provider.config.id, 'search', { q, genre })
    const cached = cache.get(key) as SearchResult | null
    if (cached) return cached

    const result = await provider.search(q, genre)
    cache.set(key, result, provider.config.ttl.search)
    return result
  })
}

function normalizeOptional(value: string | undefined): string | undefined {
  const normalized = value?.trim()
  return normalized ? normalized : undefined
}
