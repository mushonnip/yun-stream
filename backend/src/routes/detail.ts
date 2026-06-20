import type { AnyElysia } from 'elysia'
import type { AnimeDetail } from '../core/provider.interface'
import type { ProviderRegistry } from '../core/registry'
import { cache, makeCacheKey } from '../core/cache'

export function mountDetailRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/anime/:slug', async ({ params }) => {
    const provider = registry.get(params.provider)
    const key = makeCacheKey(provider.config.id, 'detail', { slug: params.slug })
    const cached = cache.get(key) as AnimeDetail | null
    if (cached) return cached

    const result = await provider.getDetail(params.slug)
    cache.set(key, result, provider.config.ttl.detail)
    return result
  })
}
