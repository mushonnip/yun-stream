import type {
  AnimeDetail,
  CatalogResult,
  IProvider,
  SearchResult,
  StreamResult,
} from '../../core/provider.interface'
import { anichinConfig } from './config'
import { getAnichinCatalog } from './catalog'
import { getAnichinDetail } from './detail'
import { getAnichinGenres } from './genres'
import { resolveAnichinStream } from './resolver'
import { searchAnichin } from './search'

export class AnichinProvider implements IProvider {
  readonly config = anichinConfig

  getCatalog(page: number, genre?: string): Promise<CatalogResult> {
    return getAnichinCatalog(this.config, page, genre)
  }

  getDetail(slug: string): Promise<AnimeDetail> {
    return getAnichinDetail(this.config, slug)
  }

  search(query: string, genre?: string): Promise<SearchResult> {
    return searchAnichin(this.config, query, genre)
  }

  resolveStream(episodeId: string): Promise<StreamResult> {
    return resolveAnichinStream(this.config, episodeId)
  }

  getGenres(): Promise<string[]> {
    return getAnichinGenres(this.config)
  }
}

export { anichinConfig }
