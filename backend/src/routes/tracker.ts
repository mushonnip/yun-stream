import type { AnyElysia } from 'elysia'
import type { ProviderRegistry } from '../core/registry'
import {
  getTrackerState,
  patchTrackerState,
  TrackerApiError,
  type TrackerPatchInput,
} from '../core/tracker'

const TRACKER_PROVIDER_ID = 'anichin'

export function mountTrackerRoutes(app: AnyElysia, registry: ProviderRegistry): void {
  app.get('/:provider/tracker/:slug', async ({ params, set }) => {
    const error = validateTrackerProvider(registry, params.provider)
    if (error) {
      set.status = error.status
      return error.body
    }

    try {
      return await getTrackerState(params.slug)
    } catch (err) {
      set.status = trackerErrorStatus(err)
      return trackerErrorBody(err)
    }
  })

  app.patch('/:provider/tracker/:slug', async ({ params, body, set }) => {
    const error = validateTrackerProvider(registry, params.provider)
    if (error) {
      set.status = error.status
      return error.body
    }

    try {
      return await patchTrackerState(params.slug, body as TrackerPatchInput)
    } catch (err) {
      set.status = trackerErrorStatus(err)
      return trackerErrorBody(err)
    }
  })
}

function validateTrackerProvider(registry: ProviderRegistry, providerId: string) {
  const provider = registry.get(providerId)
  if (provider.config.id === TRACKER_PROVIDER_ID) return null

  return {
    status: 400,
    body: {
      enabled: false,
      record: null,
      error: 'tracker_provider_unsupported',
      message: 'Tracker integration is only available for the anichin provider.',
    },
  }
}

function trackerErrorStatus(err: unknown): number {
  if (err instanceof TrackerApiError && err.status === 503) return 503
  if (err instanceof TrackerApiError) return 502
  return 500
}

function trackerErrorBody(err: unknown) {
  if (err instanceof TrackerApiError && err.status === 503) {
    return {
      enabled: false,
      record: null,
      error: 'tracker_disabled',
      message: err.message,
    }
  }

  return {
    enabled: true,
    record: null,
    error: 'tracker_request_failed',
    message: err instanceof Error ? err.message : 'Tracker request failed',
  }
}
