import type { CheerioAPI } from 'cheerio'
import type {
  AnimeDetail,
  Episode,
  ProviderConfig,
} from '../../core/provider.interface'
import { fetchHtml } from '../../core/fetcher'
import { absoluteUrl, extractSlug, normalizeText, parseStatus } from './catalog'

const TITLE_SELECTORS = ['h1.entry-title', 'h1', '.entry-title', '.post-title']
const POSTER_SELECTORS = ['.thumb img', '.poster img', '.entry-content img', 'img.wp-post-image']
const SYNOPSIS_SELECTORS = ['.synopsis p', '.entry-content p', '.desc p', '.entry-content']
const GENRE_SELECTOR_GROUPS = [
  ['.genxed a', '.genre a', '.genres span a', '.genres a'],
  ['.info a[href*="/genre/"]', '.spe a[href*="/genre/"]', '.tsinfo a[href*="/genre/"]'],
]
const EPISODE_SELECTORS = ['.eplister li', '.episodelist li', '.eps-list li', '#episodelist li']

export async function getAnichinDetail(
  config: ProviderConfig,
  slug: string,
): Promise<AnimeDetail> {
  const url = new URL(`/${slug.replace(/^\/+|\/+$/g, '')}/`, config.baseUrl).toString()
  const $ = await fetchHtml(url)
  const fullText = normalizeText($('body').text())
  const series = getSeriesReference($, config.baseUrl)

  return {
    slug: series.slug || slug,
    title: series.title || getFirstText($, TITLE_SELECTORS) || slug,
    poster: getPoster($, config.baseUrl),
    synopsis: getFirstText($, SYNOPSIS_SELECTORS),
    genres: getGenres($),
    status: parseStatus(fullText),
    episodes: getEpisodes($, config.baseUrl),
    totalEpisodes: getTotalEpisodes($),
    provider: config.id,
  }
}

function getSeriesReference($: CheerioAPI, baseUrl: string) {
  const link = $('.det h2 a[href]').first()
  const href = link.attr('href')
  const title = normalizeText(link.text())

  return {
    slug: href ? extractSlug(href, baseUrl) : '',
    title,
  }
}

function getFirstText($: CheerioAPI, selectors: string[]): string {
  for (const selector of selectors) {
    const text = normalizeText($(selector).first().text())
    if (text) return text
  }
  return ''
}

function getPoster($: CheerioAPI, baseUrl: string): string {
  for (const selector of POSTER_SELECTORS) {
    const image = $(selector).first()
    const src = image.attr('data-src') ?? image.attr('data-lazy-src') ?? image.attr('src')
    if (src) return absoluteUrl(src, baseUrl)
  }
  return ''
}

function getGenres($: CheerioAPI): string[] {
  for (const selectors of GENRE_SELECTOR_GROUPS) {
    const genres = collectGenres($, selectors)
    if (genres.length > 0) return genres
  }

  return []
}

function collectGenres($: CheerioAPI, selectors: string[]): string[] {
  const genres = new Set<string>()

  for (const selector of selectors) {
    $(selector).each((_, element) => {
      const value = normalizeText($(element).text()).toLowerCase()
      if (value) genres.add(value)
    })
  }

  return [...genres]
}

function getTotalEpisodes($: CheerioAPI): number | undefined {
  const text = normalizeText($('.det span').first().text())
  const match = text.match(/\s(\d+)\s*\/\s*(\d+)/)
  const total = match?.[2] ? Number.parseInt(match[2], 10) : Number.NaN
  return Number.isFinite(total) ? total : undefined
}

function getEpisodes($: CheerioAPI, baseUrl: string): Episode[] {
  const episodes: Episode[] = []
  const seen = new Set<string>()
  const selector = EPISODE_SELECTORS.find((candidate) => $(candidate).length > 0)
  if (!selector) return episodes

  $(selector).each((index, element) => {
    const item = $(element)
    const link = item.is('a[href]') ? item : item.find('a[href]').first()
    const href = link.attr('href')
    if (!href) return

    const id = extractEpisodeId(href, baseUrl)
    if (!id || seen.has(id)) return

    const title = normalizeText(item.find('.epl-title').first().text())
    const text = title || normalizeText(link.text() || item.text())
    const number = parseEpisodeNumber(text, item.attr('data-num'), link.attr('data-num')) ?? index + 1

    seen.add(id)
    episodes.push({
      id,
      number,
      title: text || `Episode ${number}`,
      url: absoluteUrl(href, baseUrl),
    })
  })

  return episodes.sort((left, right) => left.number - right.number)
}

function extractEpisodeId(href: string, baseUrl: string): string {
  const slug = extractSlug(href, baseUrl)
  return slug.split('/').filter(Boolean).at(-1) ?? ''
}

function parseEpisodeNumber(
  text: string,
  itemNumber?: string,
  linkNumber?: string,
): number | undefined {
  const explicit = Number.parseFloat(itemNumber ?? linkNumber ?? '')
  if (Number.isFinite(explicit)) return explicit

  const episodeMatch = text.match(/(?:episode|eps?|ep)\s*([0-9]+(?:\.[0-9]+)?)/i)
  if (episodeMatch?.[1]) return Number.parseFloat(episodeMatch[1])

  const numbers = [...text.matchAll(/([0-9]+(?:\.[0-9]+)?)/g)]
  const last = numbers.at(-1)?.[1]
  return last ? Number.parseFloat(last) : undefined
}
