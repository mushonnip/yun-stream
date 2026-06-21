export type AnimeStatus = 'ongoing' | 'completed' | 'unknown'

export interface AnimeItem {
  slug: string
  title: string
  poster: string
  status: AnimeStatus
  latestEpisode?: string
  provider: string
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
  provider: string
}

export interface StreamResult {
  episodeId: string
  streamUrl: string
  type: 'hls' | 'mp4' | 'embed'
  subtitleUrl?: string
  sources?: StreamSource[]
  provider: string
}

export interface StreamSource {
  name: string
  streamUrl: string
  type: 'hls' | 'mp4' | 'embed'
  quality?: string
  headers?: Record<string, string>
}

export interface SearchResult {
  query: string
  items: AnimeItem[]
}

export interface CatalogResult {
  page: number
  totalPages?: number
  hasPreviousPage: boolean
  hasNextPage: boolean
  items: AnimeItem[]
}

export interface ProviderConfig {
  id: string
  name: string
  baseUrl: string
  language: string
  enabled: boolean
  ttl: {
    catalog: number
    detail: number
    stream: number
    search: number
  }
}

export interface IProvider {
  readonly config: ProviderConfig

  getCatalog(page: number, genre?: string): Promise<CatalogResult>
  getDetail(slug: string): Promise<AnimeDetail>
  search(query: string, genre?: string): Promise<SearchResult>
  resolveStream(episodeId: string): Promise<StreamResult>
  getGenres(): Promise<string[]>
}
