import { load, type CheerioAPI } from 'cheerio'
import { ScrapeError } from './errors'

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
  'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
}

export async function fetchText(
  url: string,
  extraHeaders?: Record<string, string>,
): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: { ...DEFAULT_HEADERS, Referer: url, ...extraHeaders },
    })

    if (!response.ok) throw new ScrapeError(url, `HTTP ${response.status}`)
    return await response.text()
  } catch (error) {
    if (error instanceof ScrapeError) throw error

    const reason = error instanceof Error ? error.message : String(error)
    throw new ScrapeError(url, reason)
  }
}

export async function fetchHtml(
  url: string,
  extraHeaders?: Record<string, string>,
): Promise<CheerioAPI> {
  const html = await fetchText(url, extraHeaders)
  return load(html)
}
