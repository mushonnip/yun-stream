import type { CheerioAPI } from 'cheerio'
import type { ProviderConfig, StreamResult, StreamSource } from '../../core/provider.interface'
import { fetchHtml } from '../../core/fetcher'
import { StreamNotFoundError } from '../../core/errors'
import { absoluteUrl, normalizeText } from './catalog'

type StreamCandidate = {
  streamUrl: string
  type: 'hls' | 'mp4'
  name?: string
  quality?: string
  headers?: Record<string, string>
}

type PlayableSource = StreamSource & {
  type: 'hls' | 'mp4'
}

type OkruVideo = {
  name?: string
  url?: string
}

type OkruMetadata = {
  hlsManifestUrl?: string
  videos?: OkruVideo[]
}

type OkruDataOptions = {
  flashvars?: {
    metadata?: string
  }
}

export async function resolveAnichinStream(
  config: ProviderConfig,
  episodeId: string,
): Promise<StreamResult> {
  const episodeUrl = buildEpisodeUrl(config.baseUrl, episodeId)
  const page = await fetchHtml(episodeUrl)
  const sources = await resolveSources(page, episodeUrl)
  const primary = sources.find(isPlayableSource) ?? sources[0]

  if (primary) {
    return {
      episodeId,
      streamUrl: primary.streamUrl,
      type: primary.type,
      sources,
      provider: config.id,
    }
  }

  throw new StreamNotFoundError(episodeId)
}

function isPlayableSource(source: StreamSource): source is PlayableSource {
  return source.type === 'hls' || source.type === 'mp4'
}

function buildEpisodeUrl(baseUrl: string, episodeId: string): string {
  try {
    return new URL(episodeId).toString()
  } catch {
    return new URL(`/${episodeId.replace(/^\/+|\/+$/g, '')}/`, baseUrl).toString()
  }
}

function findStreamCandidate($: CheerioAPI, pageUrl: string): StreamCandidate | null {
  const tagCandidate = findTagCandidate($, pageUrl)
  if (tagCandidate) return tagCandidate

  return findScriptCandidate($.html(), pageUrl)
}

async function resolveSources($: CheerioAPI, pageUrl: string): Promise<StreamSource[]> {
  const direct = findStreamCandidate($, pageUrl)
  const iframeSources = getIframeSources($, pageUrl)
  const sources: StreamSource[] = []

  if (direct) sources.push(toStreamSource(direct, 'Direct'))

  for (const iframeSource of iframeSources) {
    const resolved = await resolveIframeSource(iframeSource, pageUrl)
    sources.push(...resolved)
  }

  return dedupeSources(sources)
}

async function resolveIframeSource(
  source: StreamSource,
  pageUrl: string,
): Promise<StreamSource[]> {
  const direct = await extractKnownHost(source)
  if (direct.length > 0) return [...direct, source]

  try {
    const iframePage = await fetchHtml(source.streamUrl, { Referer: pageUrl })
    const candidate = findStreamCandidate(iframePage, source.streamUrl)
    if (candidate) return [toStreamSource(candidate, source.name), source]
  } catch {
    // Keep embed sources available to clients that can open web players.
  }

  return [source]
}

function getIframeSources($: CheerioAPI, pageUrl: string): StreamSource[] {
  const sources: StreamSource[] = []

  $('.player-embed iframe[src], .video-content iframe[src]').each((_, element) => {
    const iframeUrl = $(element).attr('src')
    if (!iframeUrl) return

    sources.push({
      name: hostLabel(iframeUrl) ?? 'Default',
      streamUrl: absoluteUrl(iframeUrl, pageUrl),
      type: 'embed',
    })
  })

  $('select.mirror option[value]').each((_, element) => {
    const encoded = $(element).attr('value')
    if (!encoded) return

    const decoded = decodeBase64Html(encoded)
    const iframeUrl = extractIframeUrl(decoded)
    if (!iframeUrl) return

    const label = normalizeText($(element).text()) || hostLabel(iframeUrl) || 'Mirror'
    sources.push({
      name: label,
      streamUrl: absoluteUrl(iframeUrl, pageUrl),
      type: 'embed',
    })
  })

  return dedupeSources(sources)
}

async function extractKnownHost(source: StreamSource): Promise<StreamSource[]> {
  const host = safeHost(source.streamUrl)

  if (/dailymotion/.test(host)) {
    const dailymotion = await extractDailymotion(source)
    if (dailymotion) return [dailymotion]
  }

  if (/ok\.ru|odnoklassniki/.test(host)) {
    return await extractOkru(source)
  }

  return []
}

async function extractDailymotion(source: StreamSource): Promise<StreamSource | null> {
  const videoId = getDailymotionId(source.streamUrl)
  if (!videoId) return null

  try {
    const metadataUrl = `https://www.dailymotion.com/player/metadata/video/${videoId}`
    const response = await fetch(metadataUrl, { headers: { Referer: source.streamUrl } })
    if (!response.ok) return null

    const metadata = (await response.json()) as DailymotionMetadata
    const auto = metadata.qualities?.auto?.find((item) => item.url)
    if (!auto?.url) return null

    return {
      name: source.name,
      streamUrl: auto.url.replaceAll('\\/', '/'),
      type: auto.type?.includes('mpegURL') ? 'hls' : 'mp4',
      quality: 'auto',
      headers: {
        Referer: 'https://www.dailymotion.com/',
      },
    }
  } catch {
    return null
  }
}

async function extractOkru(source: StreamSource): Promise<StreamSource[]> {
  const embedUrl = toOkruEmbedUrl(source.streamUrl)
  const headers = createOkruHeaders(embedUrl)

  try {
    const page = await fetchHtml(embedUrl, headers)
    const metadata = parseOkruMetadata(page)
    if (!metadata) return []

    const sources: StreamSource[] = []
    const baseName = 'OK.ru'
    const hlsUrl = cleanOkruUrl(metadata.hlsManifestUrl)

    if (hlsUrl) {
      sources.push({
        name: `${baseName} HLS`,
        streamUrl: hlsUrl,
        type: 'hls',
        quality: 'auto',
        headers,
      })
    }

    for (const video of metadata.videos ?? []) {
      const videoUrl = cleanOkruUrl(video.url)
      if (!videoUrl) continue

      const quality = formatOkruQuality(video.name)
      sources.push({
        name: quality ? `${baseName} ${quality}` : baseName,
        streamUrl: videoUrl,
        type: isHlsUrl(videoUrl) ? 'hls' : 'mp4',
        quality,
        headers,
      })
    }

    return dedupeSources(sources)
  } catch {
    return []
  }
}

function parseOkruMetadata($: CheerioAPI): OkruMetadata | null {
  const optionsText = $('[data-module="OKVideo"][data-options]').attr('data-options')
  const options = parseJson<OkruDataOptions>(optionsText)
  const metadata = parseJson<OkruMetadata>(options?.flashvars?.metadata)

  if (metadata?.hlsManifestUrl || metadata?.videos?.length) return metadata

  return parseOkruMetadataFromHtml($.html())
}

function parseOkruMetadataFromHtml(html: string): OkruMetadata | null {
  const normalized = html
    .replaceAll('&quot;', '"')
    .replaceAll('\\&quot;', '"')
    .replaceAll('\\\\', '\\')
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))

  const hlsManifestUrl = normalized.match(/"hlsManifestUrl"\s*:\s*"([^"]+)"/i)?.[1]
  const videosText = normalized.match(/"videos"\s*:\s*(\[[^\]]*])/i)?.[1]

  return {
    hlsManifestUrl,
    videos: parseJson<OkruVideo[]>(videosText) ?? [],
  }
}

function parseJson<T>(value: string | undefined): T | null {
  if (!value) return null

  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

function toOkruEmbedUrl(value: string): string {
  try {
    const parsed = new URL(value)
    parsed.protocol = 'https:'
    parsed.hostname = 'ok.ru'
    parsed.pathname = parsed.pathname.replace(/^\/video\//i, '/videoembed/')
    return parsed.toString()
  } catch {
    return value.replace('/video/', '/videoembed/')
  }
}

function createOkruHeaders(originUrl: string): Record<string, string> {
  const origin = getOrigin(originUrl) ?? 'https://ok.ru'

  return {
    Accept: '*/*',
    Connection: 'keep-alive',
    Origin: origin,
    Referer: `${origin}/`,
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'cross-site',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  }
}

function getOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

function cleanOkruUrl(value: string | undefined): string {
  const cleaned = cleanCandidate(value ?? '').replaceAll('\\u0026', '&')
  if (!cleaned) return ''
  if (cleaned.startsWith('//')) return `https:${cleaned}`
  return cleaned
}

function formatOkruQuality(value: string | undefined): string | undefined {
  if (!value) return undefined

  const normalized = value.trim().toLowerCase()
  const qualityMap: Record<string, string> = {
    mobile: '144p',
    lowest: '240p',
    low: '360p',
    sd: '480p',
    hd: '720p',
    full: '1080p',
    quad: '1440p',
    ultra: '4K',
  }

  return qualityMap[normalized] ?? value.toUpperCase()
}

async function resolveFromIframes(
  $: CheerioAPI,
  pageUrl: string,
): Promise<StreamCandidate | null> {
  const iframeUrls = getIframeSources($, pageUrl)
    .map((source) => source.streamUrl)
    .slice(0, 5)

  for (const iframeUrl of iframeUrls) {
    try {
      const iframePage = await fetchHtml(iframeUrl, { Referer: pageUrl })
      const direct = findStreamCandidate(iframePage, iframeUrl)
      if (direct) return direct

      const knownHost = findKnownEmbedCandidate(iframePage.html(), iframeUrl)
      if (knownHost) return knownHost
    } catch {
      continue
    }
  }

  return null
}

function findTagCandidate($: CheerioAPI, pageUrl: string): StreamCandidate | null {
  const src = $('source[src], video[src]')
    .map((_, element) => $(element).attr('src'))
    .get()
    .find((candidate) => isStreamUrl(candidate))

  return src ? toStreamCandidate(src, pageUrl) : null
}

function findScriptCandidate(html: string, pageUrl: string): StreamCandidate | null {
  const patterns = [
    /(?:file|src|url)\s*[:=]\s*["']([^"']+\.(?:m3u8|mp4)(?:\?[^"']*)?)["']/gi,
    /["'](https?:\\?\/\\?\/[^"']+\.(?:m3u8|mp4)(?:\?[^"']*)?)["']/gi,
  ]

  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      const candidate = match[1]
      const stream = candidate && isStreamUrl(candidate) ? toStreamCandidate(candidate, pageUrl) : null
      if (stream) return stream
    }
  }

  return null
}

function findKnownEmbedCandidate(html: string, iframeUrl: string): StreamCandidate | null {
  const host = safeHost(iframeUrl)

  if (/blogger|blogspot/.test(host)) {
    const match = html.match(/"play_url"\s*:\s*"([^"]+)"/i)
    const stream = match?.[1] ? toStreamCandidate(match[1], iframeUrl) : null
    if (stream) return stream
  }

  if (/streamtape/.test(host)) {
    const match = html.match(/https?:\\?\/\\?\/[^"']*(?:streamtape|tapecontent)[^"']+\.(?:m3u8|mp4)(?:\?[^"']*)?/i)
    const stream = match?.[0] ? toStreamCandidate(match[0], iframeUrl) : null
    if (stream) return stream
  }

  if (/dood|doods/.test(host)) {
    const match = html.match(/https?:\\?\/\\?\/[^"']*(?:dood|doods)[^"']+\.(?:m3u8|mp4)(?:\?[^"']*)?/i)
    const stream = match?.[0] ? toStreamCandidate(match[0], iframeUrl) : null
    if (stream) return stream
  }

  return findScriptCandidate(html, iframeUrl)
}

function toStreamCandidate(value: string, pageUrl: string): StreamCandidate | null {
  const streamUrl = absoluteUrl(cleanCandidate(value), pageUrl)
  if (!isStreamUrl(streamUrl)) return null

  return {
    streamUrl,
    type: streamUrl.includes('.m3u8') ? 'hls' : 'mp4',
  }
}

function toStreamSource(candidate: StreamCandidate, fallbackName: string): StreamSource {
  return {
    name: candidate.name ?? fallbackName,
    streamUrl: candidate.streamUrl,
    type: candidate.type,
    quality: candidate.quality,
    headers: candidate.headers,
  }
}

function isStreamUrl(value: string): boolean {
  return /\.(m3u8|mp4)(?:[?#]|$)/i.test(cleanCandidate(value))
}

function isHlsUrl(value: string): boolean {
  return /\.m3u8(?:[?#]|$)/i.test(cleanCandidate(value))
}

function cleanCandidate(value: string): string {
  return value
    .replaceAll('\\/', '/')
    .replaceAll('&amp;', '&')
    .replace(/^["']|["']$/g, '')
    .trim()
}

function decodeBase64Html(value: string): string {
  try {
    return Buffer.from(value, 'base64').toString('utf8')
  } catch {
    return ''
  }
}

function extractIframeUrl(html: string): string {
  const match = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)
  return match?.[1] ?? ''
}

function getDailymotionId(url: string): string {
  try {
    const parsed = new URL(url)
    const queryId = parsed.searchParams.get('video')
    if (queryId) return queryId

    const pathMatch = parsed.pathname.match(/(?:video|embed\/video)\/([^/?]+)/i)
    if (pathMatch?.[1]) return pathMatch[1]
  } catch {
    return ''
  }

  return ''
}

function hostLabel(value: string): string | null {
  const host = safeHost(value)
  if (!host) return null
  if (host.includes('dailymotion')) return 'Dailymotion'
  if (host.includes('ok.ru')) return 'OK.ru'
  if (host.includes('rumble')) return 'Rumble'
  if (host.includes('rpmvid')) return 'RPM Share'
  if (host.includes('turbovidhls')) return 'New Player'
  if (host.includes('abyss')) return 'Abyss'
  if (host.includes('rubyvid')) return 'Streamruby'
  if (host.includes('morencius')) return 'VidHide'
  return host.replace(/^www\./, '')
}

function dedupeSources<T extends { streamUrl: string; name?: string }>(sources: T[]): T[] {
  const seen = new Set<string>()
  return sources.filter((source) => {
    const key = `${source.name ?? ''}:${source.streamUrl}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function safeHost(value: string): string {
  try {
    return new URL(value).host.toLowerCase()
  } catch {
    return ''
  }
}

type DailymotionMetadata = {
  qualities?: {
    auto?: Array<{
      type?: string
      url?: string
    }>
  }
}
