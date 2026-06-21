import Hls, { type HlsConfig } from 'hls.js'

export const PLAYER_BUFFER_TIMEOUT_MS = 15000

export interface HlsQualityLevel {
  index: number
  label: string
  width?: number
  height?: number
  bitrate?: number
}

interface PlayerOptions {
  onError?: (message: string) => void
  onQualityLevels?: (levels: HlsQualityLevel[]) => void
  startPosition?: number
}

export function initPlayer(
  videoEl: HTMLVideoElement,
  streamUrl: string,
  options: PlayerOptions = {},
): Hls | null {
  if (isHlsUrl(streamUrl) && Hls.isSupported()) {
    const hls = new Hls({
      enableWorker: false,
      startPosition: options.startPosition ?? -1,
      manifestLoadingTimeOut: PLAYER_BUFFER_TIMEOUT_MS,
      manifestLoadingMaxRetry: 0,
      levelLoadingTimeOut: PLAYER_BUFFER_TIMEOUT_MS,
      levelLoadingMaxRetry: 0,
      fragLoadingTimeOut: PLAYER_BUFFER_TIMEOUT_MS,
      fragLoadingMaxRetry: 0,
      manifestLoadPolicy: createFiveSecondLoadPolicy(),
      playlistLoadPolicy: createFiveSecondLoadPolicy(),
      fragLoadPolicy: createFiveSecondLoadPolicy(),
      keyLoadPolicy: createFiveSecondLoadPolicy(),
    })

    if (options.onError) {
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) options.onError?.(data.details || 'Stream failed to load')
      })
    }

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      const levels = toQualityLevels(hls.levels)
      options.onQualityLevels?.(levels)

      const highestLevelIndex = findHighestQualityLevelIndex(levels)
      if (highestLevelIndex !== null) {
        hls.currentLevel = highestLevelIndex
      }
    })

    hls.loadSource(streamUrl)
    hls.attachMedia(videoEl)
    return hls
  }

  options.onQualityLevels?.([])
  videoEl.src = streamUrl
  videoEl.addEventListener('error', () => options.onError?.('Video failed to load'), { once: true })
  return null
}

function createFiveSecondLoadPolicy(): HlsConfig['fragLoadPolicy'] {
  return {
    default: {
      maxTimeToFirstByteMs: PLAYER_BUFFER_TIMEOUT_MS,
      maxLoadTimeMs: PLAYER_BUFFER_TIMEOUT_MS,
      timeoutRetry: {
        maxNumRetry: 0,
        retryDelayMs: 0,
        maxRetryDelayMs: 0,
      },
      errorRetry: {
        maxNumRetry: 0,
        retryDelayMs: 0,
        maxRetryDelayMs: 0,
      },
    },
  }
}

export function destroyPlayer(hls: Hls | null, videoEl: HTMLVideoElement) {
  hls?.destroy()
  videoEl.pause()
  videoEl.removeAttribute('src')
  videoEl.load()
}

export function isHlsUrl(streamUrl: string): boolean {
  return /\.m3u8(?:[?#]|$)/i.test(streamUrl)
}

export function findHighestQualityLevelIndex(levels: HlsQualityLevel[]): number | null {
  if (!levels.length) return null

  return levels.reduce((best, current) => {
    const bestScore = qualityScore(best)
    const currentScore = qualityScore(current)

    if (currentScore.height !== bestScore.height) return currentScore.height > bestScore.height ? current : best
    if (currentScore.pixels !== bestScore.pixels) return currentScore.pixels > bestScore.pixels ? current : best
    if (currentScore.bitrate !== bestScore.bitrate) return currentScore.bitrate > bestScore.bitrate ? current : best
    return current.index > best.index ? current : best
  }).index
}

type HlsLevel = Hls['levels'][number]

function toQualityLevels(levels: HlsLevel[]): HlsQualityLevel[] {
  const qualityLevels = levels.map((level, index) => {
    const width = finiteNumber(level.width)
    const height = finiteNumber(level.height)
    const bitrate = finiteNumber(level.maxBitrate) ?? finiteNumber(level.bitrate)

    return {
      index,
      label: formatQualityLabel({ index, width, height, bitrate }),
      width,
      height,
      bitrate,
    }
  })

  const counts = new Map<string, number>()
  qualityLevels.forEach((level) => counts.set(level.label, (counts.get(level.label) ?? 0) + 1))

  return qualityLevels.map((level) => {
    if ((counts.get(level.label) ?? 0) <= 1 || !level.bitrate) return level
    return {
      ...level,
      label: `${level.label} - ${formatBitrate(level.bitrate)}`,
    }
  })
}

function formatQualityLabel(level: Pick<HlsQualityLevel, 'index' | 'width' | 'height' | 'bitrate'>): string {
  if (level.height) return `${level.height}p`
  if (level.bitrate) return formatBitrate(level.bitrate)
  return `Level ${level.index + 1}`
}

function formatBitrate(bitrate: number): string {
  if (bitrate >= 1_000_000) {
    const mbps = bitrate / 1_000_000
    return `${mbps >= 10 ? Math.round(mbps) : mbps.toFixed(1)} Mbps`
  }

  return `${Math.round(bitrate / 1000)} kbps`
}

function finiteNumber(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function qualityScore(level: HlsQualityLevel) {
  return {
    height: level.height ?? 0,
    pixels: (level.width ?? 0) * (level.height ?? 0),
    bitrate: level.bitrate ?? 0,
  }
}
