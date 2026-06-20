import type { ProviderConfig, SearchResult } from '../../core/provider.interface'
import { fetchHtml } from '../../core/fetcher'
import { parseAnimeItems } from './catalog'

export async function searchAnichin(
  config: ProviderConfig,
  query: string,
  genre?: string,
): Promise<SearchResult> {
  const url = buildSearchUrl(config.baseUrl, query, genre)
  const $ = await fetchHtml(url)

  return {
    query,
    items: parseAnimeItems($, config),
  }
}

function buildSearchUrl(baseUrl: string, query: string, genre?: string): string {
  const url = new URL(genre ? `/genre/${genre.trim().replace(/^\/+|\/+$/g, '')}/` : '/', baseUrl)
  url.searchParams.set('s', query)
  return url.toString()
}
