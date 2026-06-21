import type {
  AnimeDetail,
  CatalogResult,
  GenresResult,
  SearchResult,
  StreamResponse,
  TrackerPatchRequest,
  TrackerStateResponse,
} from '../types/api'

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://192.168.1.100:3000').replace(/\/$/, '')
const PROVIDER_ID = import.meta.env.VITE_PROVIDER_ID ?? 'anichin'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/${PROVIDER_ID}${path}`, init)

  if (!response.ok) {
    let detail = response.statusText

    try {
      const body = (await response.json()) as { message?: string; error?: string }
      detail = body.message ?? body.error ?? detail
    } catch {
      detail = response.statusText
    }

    throw new Error(detail || `Request failed with ${response.status}`)
  }

  return response.json() as Promise<T>
}

export const api = {
  catalog(page = 1, genre?: string) {
    const params = new URLSearchParams({ page: String(page) })
    if (genre) params.set('genre', genre)
    return request<CatalogResult>(`/anime?${params.toString()}`)
  },

  genres() {
    return request<GenresResult>('/genres')
  },

  search(query: string, genre?: string) {
    const params = new URLSearchParams({ q: query })
    if (genre) params.set('genre', genre)
    return request<SearchResult>(`/search?${params.toString()}`)
  },

  detail(slug: string) {
    return request<AnimeDetail>(`/anime/${encodeURIComponent(slug)}`)
  },

  stream(episodeId: string) {
    return request<StreamResponse>(`/stream/${encodeURIComponent(episodeId)}`)
  },

  tracker(slug: string) {
    return request<TrackerStateResponse>(`/tracker/${encodeURIComponent(slug)}`)
  },

  updateTracker(slug: string, patch: TrackerPatchRequest) {
    return request<TrackerStateResponse>(`/tracker/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    })
  },
}

export { API_BASE_URL, PROVIDER_ID }
