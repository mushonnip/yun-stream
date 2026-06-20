import type { ProviderConfig } from '../../core/provider.interface'
import { fetchHtml } from '../../core/fetcher'
import { extractSlug, normalizeText } from './catalog'

const GENRE_LINK_SELECTORS = [
  '.genre a[href]',
  '.genres a[href]',
  '.menu-item a[href*="/genre/"]',
  'a[href*="/genre/"]',
]

export async function getAnichinGenres(config: ProviderConfig): Promise<string[]> {
  const $ = await fetchHtml(config.baseUrl)
  const genres = new Set<string>()

  for (const selector of GENRE_LINK_SELECTORS) {
    $(selector).each((_, element) => {
      const href = $(element).attr('href')
      const label = normalizeText($(element).text()).toLowerCase()
      const slug = href ? extractGenreSlug(href, config.baseUrl) : ''
      const genre = slug || label
      if (genre) genres.add(genre)
    })
  }

  return [...genres].sort((left, right) => left.localeCompare(right))
}

function extractGenreSlug(href: string, baseUrl: string): string {
  const slug = extractSlug(href, baseUrl)
  const match = slug.match(/(?:^|\/)genre\/([^/]+)/i)
  return match?.[1] ? decodeURIComponent(match[1]).toLowerCase() : ''
}
