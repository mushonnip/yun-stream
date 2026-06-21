export type AnimeStatus = 'ongoing' | 'completed' | 'unknown' | string

export interface AnimeItem {
  slug: string
  title: string
  poster: string
  status: AnimeStatus
  latestEpisode?: string
  provider?: string
}

export interface Episode {
  id: string
  number: number
  title: string
  url: string
}

export interface AnimeDetail {
  slug: string
  title: string
  poster: string
  synopsis: string
  genres: string[]
  status: AnimeStatus
  episodes: Episode[]
  totalEpisodes?: number
  provider?: string
}

export interface StreamSource {
  name: string
  streamUrl: string
  type: 'hls' | 'mp4' | 'embed'
  quality?: string
  headers?: Record<string, string>
}

export interface StreamResponse {
  episodeId: string
  streamUrl: string
  type: 'hls' | 'mp4' | 'embed'
  subtitleUrl?: string
  sources?: StreamSource[]
  provider?: string
}

export interface CatalogResult {
  page: number
  totalPages?: number
  hasPreviousPage: boolean
  hasNextPage: boolean
  items: AnimeItem[]
}

export interface SearchResult {
  query: string
  items: AnimeItem[]
}

export interface GenresResult {
  genres: string[]
}

export interface TrackerRecord {
  title: string
  seriesUrl: string
  isFavorite: boolean
  completedEpisodes: string[]
  totalEpisodes: number | null
  lastUpdated: number | null
}

export interface TrackerStateResponse {
  enabled: boolean
  record: TrackerRecord | null
  error?: string
  message?: string
}

export interface TrackerPatchRequest {
  title?: string
  totalEpisodes?: number
  isFavorite?: boolean
  episodeUrl?: string
  completed?: boolean
}
