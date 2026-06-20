import type { AnyElysia } from 'elysia'
import type { CatalogResult } from '../core/provider.interface'
import type { ProviderRegistry } from '../core/registry'
import { cache, makeCacheKey } from '../core/cache'

export function mountCatalogRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/anime', async ({ params, query, set }) => {
    const provider = registry.get(params.provider)
    const page = parsePage(query.page)

    if (!page) {
      set.status = 400
      return { error: 'bad_request', message: 'page must be a positive number' }
    }

    const genre = normalizeOptional(query.genre)
    const key = makeCacheKey(provider.config.id, 'catalog', { page, genre })
    const cached = cache.get(key) as CatalogResult | null
    if (cached) return cached

    const result = await provider.getCatalog(page, genre)
    cache.set(key, result, provider.config.ttl.catalog)
    return result
  })
}

function parsePage(value: string | undefined): number | null {
  if (!value) return 1
  const page = Number.parseInt(value, 10)
  return Number.isFinite(page) && page > 0 ? page : null
}

function normalizeOptional(value: string | undefined): string | undefined {
  const normalized = value?.trim()
  return normalized ? normalized : undefined
}
