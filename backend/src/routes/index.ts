import type { AnyElysia } from 'elysia'
import type { ProviderRegistry } from '../core/registry'
import { mountCatalogRoutes } from './catalog'
import { mountDetailRoutes } from './detail'
import { mountGenresRoutes } from './genres'
import { mountMetaRoutes } from './meta'
import { mountSearchRoutes } from './search'
import { mountStreamRoutes } from './stream'
import { mountTrackerRoutes } from './tracker'

export function mountRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  // app.onRequest(({ request, path }) => {
  //   console.debug(`[routes] ${request.method} ${path}`)
  // })

  mountMetaRoutes(app, registry)
  mountCatalogRoutes(app, registry)
  mountDetailRoutes(app, registry)
  mountTrackerRoutes(app, registry)
  mountSearchRoutes(app, registry)
  mountStreamRoutes(app, registry)
  mountGenresRoutes(app, registry)
}
