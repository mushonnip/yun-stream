import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { ProviderNotFoundError, ScrapeError, StreamNotFoundError } from './core/errors'
import { registry } from './core/registry'
import { registerDefaultProviders } from './providers'
import { mountRoutes } from './routes'

registerDefaultProviders(registry)

export const app = new Elysia()
  .use(cors())
  .onError(({ error, set }) => {
    if (error instanceof ProviderNotFoundError) {
      set.status = 404
      return { error: 'provider_not_found', message: error.message }
    }

    if (error instanceof ScrapeError) {
      set.status = 502
      return { error: 'scrape_failed', message: error.message }
    }

    if (error instanceof StreamNotFoundError) {
      set.status = 404
      return {
        error: 'stream_not_found',
        episodeId: error.episodeId,
        message: error.message,
      }
    }

    set.status = 500
    return {
      error: 'internal_error',
      message: error instanceof Error ? error.message : 'Unexpected error',
    }
  })

mountRoutes(app, registry)

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3000)
  app.listen({
    port,
    hostname: '0.0.0.0',
  })

  console.log(`Server running on port ${port}`)
}

export default app
