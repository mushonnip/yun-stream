export interface TrackerRecord {
  title: string
  seriesUrl: string
  isFavorite: boolean
  completedEpisodes: string[]
  totalEpisodes: number | null
  lastUpdated: number | null
}

export interface TrackerState {
  enabled: boolean
  record: TrackerRecord | null
}

export interface TrackerPatchInput {
  title?: unknown
  totalEpisodes?: unknown
  isFavorite?: unknown
  episodeUrl?: unknown
  completed?: unknown
}

interface TrackerApiRecordResponse {
  record?: TrackerRecord | null
}

interface TrackerApiMutationResponse {
  ok?: boolean
}

export class TrackerApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export function isTrackerEnabled(): boolean {
  return Boolean(getTrackerBaseUrl() && getTrackerAuth())
}

export async function getTrackerState(slug: string): Promise<TrackerState> {
  if (!isTrackerEnabled()) {
    return { enabled: false, record: null }
  }

  return {
    enabled: true,
    record: await fetchTrackerRecord(seriesUrlFromSlug(slug)),
  }
}

export async function patchTrackerState(
  slug: string,
  input: TrackerPatchInput,
): Promise<TrackerState> {
  if (!isTrackerEnabled()) {
    throw new TrackerApiError(503, 'Tracker is not configured')
  }

  const seriesUrl = seriesUrlFromSlug(slug)
  const existing = await fetchTrackerRecord(seriesUrl)
  const next = mergeTrackerRecord(seriesUrl, existing, input)

  await upsertTrackerRecord(next)

  return {
    enabled: true,
    record: next,
  }
}

export function seriesUrlFromSlug(slug: string): string {
  const cleanSlug = slug.trim().replace(/^\/+|\/+$/g, '')
  const seriesSlug = deriveSeriesSlugFromEpisodeSlug(cleanSlug) ?? cleanSlug
  return seriesSlug ? `/${seriesSlug}/` : '/'
}

export function normalizeTrackerPath(value: string): string {
  try {
    const url = new URL(value, 'https://anichin.moe')
    url.hash = ''
    return `${url.pathname}${url.search}`
  } catch {
    const clean = value.trim().replace(/#.*$/, '')
    return clean.startsWith('/') ? clean : `/${clean}`
  }
}

function mergeTrackerRecord(
  seriesUrl: string,
  existing: TrackerRecord | null,
  input: TrackerPatchInput,
): TrackerRecord {
  const completedEpisodes = new Set(existing?.completedEpisodes ?? [])
  const episodeUrl = getOptionalString(input.episodeUrl)
  const completed = getOptionalBoolean(input.completed)

  if (episodeUrl && completed !== null) {
    const episodePath = normalizeTrackerPath(episodeUrl)
    if (completed) completedEpisodes.add(episodePath)
    else completedEpisodes.delete(episodePath)
  }

  return {
    title: getOptionalString(input.title) ?? existing?.title ?? '',
    seriesUrl,
    isFavorite: getOptionalBoolean(input.isFavorite) ?? existing?.isFavorite ?? false,
    completedEpisodes: [...completedEpisodes],
    totalEpisodes: getOptionalNumber(input.totalEpisodes) ?? existing?.totalEpisodes ?? null,
    lastUpdated: Date.now(),
  }
}

async function fetchTrackerRecord(seriesUrl: string): Promise<TrackerRecord | null> {
  const url = new URL('/state', getTrackerBaseUrl())
  url.searchParams.set('seriesUrl', seriesUrl)

  const data = await requestTracker<TrackerApiRecordResponse>(`${url.pathname}${url.search}`)
  return data.record ? sanitizeTrackerRecord(data.record, seriesUrl) : null
}

async function upsertTrackerRecord(record: TrackerRecord): Promise<void> {
  await requestTracker<TrackerApiMutationResponse>('/state', {
    method: 'PUT',
    body: JSON.stringify(record),
  })
}

async function requestTracker<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getTrackerBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: getTrackerAuth(),
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => response.statusText)
    throw new TrackerApiError(response.status, detail || response.statusText)
  }

  return response.json() as Promise<T>
}

function sanitizeTrackerRecord(record: TrackerRecord, fallbackSeriesUrl: string): TrackerRecord {
  return {
    title: typeof record.title === 'string' ? record.title : '',
    seriesUrl: typeof record.seriesUrl === 'string' ? record.seriesUrl : fallbackSeriesUrl,
    isFavorite: Boolean(record.isFavorite),
    completedEpisodes: Array.isArray(record.completedEpisodes)
      ? record.completedEpisodes.filter((value): value is string => typeof value === 'string')
      : [],
    totalEpisodes: typeof record.totalEpisodes === 'number' ? record.totalEpisodes : null,
    lastUpdated: typeof record.lastUpdated === 'number' ? record.lastUpdated : null,
  }
}

function getTrackerBaseUrl(): string {
  return (process.env.TRACKER_API_BASE_URL ?? '').replace(/\/$/, '')
}

function getTrackerAuth(): string {
  return process.env.TRACKER_API_AUTH ?? ''
}

function deriveSeriesSlugFromEpisodeSlug(slug: string): string | null {
  const markerIndex = slug.indexOf('-episode-')
  if (markerIndex === -1) return null

  const seriesSlug = slug.slice(0, markerIndex).replace(/^\/+|\/+$/g, '')
  return seriesSlug || null
}

function getOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getOptionalBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

function getOptionalNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return value
}
