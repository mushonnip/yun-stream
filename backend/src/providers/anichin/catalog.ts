import type { CheerioAPI } from 'cheerio'
import type { Element } from 'domhandler'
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
const PAGINATION_LINK_SELECTORS = ['.pagination a[href]', '.page-numbers[href]', 'a[href]']

export async function getAnichinCatalog(
  config: ProviderConfig,
  page: number,
  genre?: string,
): Promise<CatalogResult> {
  const url = buildCatalogUrl(config.baseUrl, page, genre)
  const $ = await fetchHtml(url)
  const pageNavigation = parsePageNavigation($, page)

  return {
    page,
    totalPages: pageNavigation.totalPages,
    hasPreviousPage: pageNavigation.hasPreviousPage,
    hasNextPage: pageNavigation.hasNextPage,
    items: parseAnimeItems($, config, { latestOnly: !genre }),
  }
}

export function parseAnimeItems(
  $: CheerioAPI,
  config: ProviderConfig,
  options?: { latestOnly?: boolean },
): AnimeItem[] {
  const cards = options?.latestOnly ? findLatestReleaseCards($) : []
  const elements =
    cards.length > 0
      ? cards
      : (() => {
          const selector = ITEM_SELECTORS.find((candidate) => $(candidate).length > 0)
          return selector ? $(selector).toArray() : []
        })()

  if (elements.length === 0) return []
  const items: AnimeItem[] = []

  for (const element of elements) {
    const card = $(element)
    const link = card.find('a[href]').first()
    const href = link.attr('href')
    const slug = href ? extractSlug(href, config.baseUrl) : ''
    const title = getTitle($, card)

    if (!slug || !title) continue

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
  }

  return dedupeBySlug(items)
}

export function buildCatalogUrl(baseUrl: string, page: number, genre?: string): string {
  const normalizedPage = Math.max(1, Math.floor(page))
  const pagePath = normalizedPage > 1 ? `page/${normalizedPage}/` : ''

  if (genre) {
    return new URL(`/genre/${cleanPathSegment(genre)}/${pagePath}`, baseUrl).toString()
  }

  return new URL(`/${pagePath}`, baseUrl).toString()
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

function parsePageNavigation($: CheerioAPI, currentPage: number) {
  let totalPages = currentPage
  let hasPreviousPage = false
  let hasNextPage = false

  for (const selector of PAGINATION_LINK_SELECTORS) {
    $(selector).each((_, element) => {
      const href = $(element).attr('href') ?? ''
      const text = normalizeText($(element).text())
      const rel = normalizeText($(element).attr('rel') ?? '')
      const ariaLabel = normalizeText($(element).attr('aria-label') ?? '')
      const title = normalizeText($(element).attr('title') ?? '')
      const label = `${text} ${rel} ${ariaLabel} ${title}`
      const page = parsePageNumberFromHref(href)

      if (page !== null && page > totalPages) totalPages = page

      if (
        (page !== null && page < currentPage) ||
        (/sebelumnya|previous|prev|newer|«|‹|←/i.test(label) && currentPage > 1)
      ) {
        hasPreviousPage = true
      }

      if (
        (page !== null && page > currentPage) ||
        /selanjutnya|next|lanjut|older|more|»|›|→/i.test(label)
      ) {
        hasNextPage = true
      }
    })
  }

  return {
    totalPages: Math.max(1, totalPages),
    hasPreviousPage,
    hasNextPage,
  }
}

function parsePageNumberFromHref(href: string): number | null {
  const match = href.match(/(?:^|\/)page\/([0-9]+)\/?$/i)
  if (!match?.[1]) return null

  const page = Number.parseInt(match[1], 10)
  return Number.isFinite(page) && page > 0 ? page : null
}

function cleanPathSegment(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, '')
}

function findLatestReleaseCards($: CheerioAPI) {
  const allElements = $('body').find('*').toArray()
  const headingIndex = allElements.findIndex((element) => {
    const tagName = element.tagName?.toLowerCase()
    if (!tagName || !/^h[1-6]$/.test(tagName)) return false
    return /rilisan terbaru/i.test(normalizeText($(element).text()))
  })

  if (headingIndex < 0) return []

  const cards: Element[] = []
  const seen = new Set<unknown>()

  for (let index = headingIndex + 1; index < allElements.length; index += 1) {
    const element = allElements[index]
    const tagName = element.tagName?.toLowerCase()

    if (
      tagName &&
      /^h[1-6]$/.test(tagName) &&
      normalizeText($(element).text()) &&
      $(element).closest('article').length === 0
    ) {
      break
    }

    const article = (tagName === 'article'
      ? element
      : $(element).closest('article').get(0)) as Element | undefined
    if (!article || article.tagName?.toLowerCase() !== 'article' || seen.has(article)) continue

    seen.add(article)
    cards.push(article)
  }

  return cards
}

function dedupeBySlug(items: AnimeItem[]): AnimeItem[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.slug)) return false
    seen.add(item.slug)
    return true
  })
}
