import type { CheerioAPI } from 'cheerio'
import type {
  AnimeItem,
  AnimeStatus,
  CatalogResult,
  ProviderConfig,
} from '../../core/provider.interface'
import { fetchHtml } from '../../core/fetcher'

const ITEM_SELECTORS = ['.latest-updates article', '.animepost', '.animeseries', 'article']
const TITLE_SELECTORS = ['h2', '.title', 'a[title]', 'h3', '.tt']
const POSTER_SELECTORS = ['img[src]', 'img[data-src]', 'img[data-lazy-src]']
const PAGE_SELECTORS = ['.pagination .page-numbers', '.pagination a', '.page-numbers']

export async function getAnichinCatalog(
  config: ProviderConfig,
  page: number,
  genre?: string,
): Promise<CatalogResult> {
  const url = buildCatalogUrl(config.baseUrl, page, genre)
  const $ = await fetchHtml(url)

  return {
    page,
    totalPages: parseTotalPages($),
    items: parseAnimeItems($, config),
  }
}

export function parseAnimeItems($: CheerioAPI, config: ProviderConfig): AnimeItem[] {
  const selector = ITEM_SELECTORS.find((candidate) => $(candidate).length > 0)
  if (!selector) return []

  const items: AnimeItem[] = []

  $(selector).each((_, element) => {
    const card = $(element)
    const link = card.find('a[href]').first()
    const href = link.attr('href')
    const slug = href ? extractSlug(href, config.baseUrl) : ''
    const title = getTitle($, card)

    if (!slug || !title) return

    const fullText = normalizeText(card.text())
    const latestEpisode = parseLatestEpisode(fullText)

    items.push({
      slug,
      title,
      poster: getPoster($, card, config.baseUrl),
      status: parseStatus(fullText),
      latestEpisode,
      provider: config.id,
    })
  })

  return dedupeBySlug(items)
}

export function buildCatalogUrl(baseUrl: string, page: number, genre?: string): string {
  const normalizedPage = Math.max(1, Math.floor(page))

  if (genre) {
    const url = new URL(`/genre/${cleanPathSegment(genre)}/`, baseUrl)
    url.searchParams.set('page', String(normalizedPage))
    return url.toString()
  }

  const url = new URL('/', baseUrl)
  url.searchParams.set('page', String(normalizedPage))
  return url.toString()
}

export function extractSlug(href: string, baseUrl: string): string {
  try {
    const url = new URL(href, baseUrl)
    return url.pathname.replace(/^\/+|\/+$/g, '')
  } catch {
    return href.replace(/^\/+|\/+$/g, '')
  }
}

export function absoluteUrl(value: string, baseUrl: string): string {
  try {
    return new URL(value, baseUrl).toString()
  } catch {
    return value
  }
}

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function parseStatus(text: string): AnimeStatus {
  if (/complete|completed|tamat|selesai/i.test(text)) return 'completed'
  if (/ongoing|berjalan|episode/i.test(text)) return 'ongoing'
  return 'unknown'
}

function getTitle($: CheerioAPI, card: ReturnType<CheerioAPI>): string {
  for (const selector of TITLE_SELECTORS) {
    const node = card.find(selector).first()
    const attrTitle = node.attr('title')
    const title = normalizeText(attrTitle ?? node.text())
    if (title) return title
  }

  const linkTitle = card.find('a[title]').first().attr('title')
  return normalizeText(linkTitle ?? card.find('a[href]').first().text())
}

function getPoster($: CheerioAPI, card: ReturnType<CheerioAPI>, baseUrl: string): string {
  for (const selector of POSTER_SELECTORS) {
    const image = card.find(selector).first()
    const src = image.attr('data-src') ?? image.attr('data-lazy-src') ?? image.attr('src')
    if (src) return absoluteUrl(src, baseUrl)
  }

  return ''
}

function parseLatestEpisode(text: string): string | undefined {
  const match = text.match(/(?:episode|eps?|ep)\s*([0-9]+(?:\.[0-9]+)?)/i)
  return match?.[1] ? `Episode ${match[1]}` : undefined
}

function parseTotalPages($: CheerioAPI): number {
  let totalPages = 1

  for (const selector of PAGE_SELECTORS) {
    $(selector).each((_, element) => {
      const text = normalizeText($(element).text())
      const page = Number.parseInt(text, 10)
      if (Number.isFinite(page) && page > totalPages) totalPages = page
    })
  }

  return totalPages
}

function cleanPathSegment(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, '')
}

function dedupeBySlug(items: AnimeItem[]): AnimeItem[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.slug)) return false
    seen.add(item.slug)
    return true
  })
}
