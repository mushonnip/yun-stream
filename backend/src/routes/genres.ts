import type { AnyElysia } from 'elysia'
import type { ProviderRegistry } from '../core/registry'
import { cache, makeCacheKey } from '../core/cache'

const GENRES_TTL_MS = 24 * 60 * 60 * 1000

export function mountGenresRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/genres', async ({ params }) => {
    const provider = registry.get(params.provider)
    const key = makeCacheKey(provider.config.id, 'genres', {})
    const cached = cache.get(key) as string[] | null
    if (cached) return { genres: cached }

    const genres = await provider.getGenres()
    cache.set(key, genres, GENRES_TTL_MS)
    return { genres }
  })
}
