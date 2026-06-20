import type { AnyElysia } from 'elysia'
import type { ProviderRegistry } from '../core/registry'
import { cache } from '../core/cache'

export function mountMetaRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/providers', () => ({
    providers: registry.list(),
  }))

  app.get('/health', () => ({
    status: 'ok',
    uptime: process.uptime(),
    providers: registry.list().filter((provider) => provider.enabled).map((provider) => provider.id),
    cachedKeys: cache.size(),
  }))
}
