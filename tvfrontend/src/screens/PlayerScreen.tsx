import type Hls from 'hls.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FocusableItem } from '../components/FocusableItem'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useApi } from '../hooks/useApi'
import { useFocus } from '../hooks/useFocus'
import { useRemote } from '../hooks/useRemote'
import { api } from '../lib/api'
import {
  destroyPlayer,
  findHighestQualityLevelIndex,
  initPlayer,
  isHlsUrl,
  PLAYER_BUFFER_TIMEOUT_MS,
  type HlsQualityLevel,
} from '../lib/player'
import type { AnimeDetail, Episode, StreamResponse, StreamSource } from '../types/api'

const HAVE_METADATA_READY_STATE = 1
const HAVE_FUTURE_DATA_READY_STATE = 3
const PLAYER_PROGRESS_FOCUS_ID = 'player-progress'

interface PlayerScreenProps {
  detail: AnimeDetail
  episode: Episode
  onBack: () => void
  registerBackInterceptor: (interceptor: () => boolean) => () => void
}

export function PlayerScreen({ detail, episode, onBack, registerBackInterceptor }: PlayerScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const hlsRef = useRef<Hls | null>(null)
  const bufferTimeoutRef = useRef<number | null>(null)
  const hideTimer = useRef<number | null>(null)
  const pendingResumePositionRef = useRef<number | null>(null)
  const seekFeedbackTimer = useRef<number | null>(null)
  const seekFeedbackRef = useRef<SeekFeedback | null>(null)
  const [activeSourceIndex, setActiveSourceIndex] = useState(0)
  const [qualityLevels, setQualityLevels] = useState<HlsQualityLevel[]>([])
  const [qualitySelection, setQualitySelection] = useState<QualitySelection>('highest')
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [seekFeedback, setSeekFeedback] = useState<SeekFeedback | null>(null)
  const [playerError, setPlayerError] = useState<string | null>(null)
  const [playerLoading, setPlayerLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState({ current: 0, duration: 0 })
  const { focusedId, setFocusedId, moveFocus, activateFocused } = useFocus(PLAYER_PROGRESS_FOCUS_ID)
  const stream = useApi(() => api.stream(episode.id), [episode.id])

  const playableSources = useMemo(() => getPlayableSources(stream.data), [stream.data])
  const activeSource = playableSources[activeSourceIndex] ?? playableSources[0] ?? null
  const isEmbedSource = activeSource?.type === 'embed'
  const sortedQualityLevels = useMemo(
    () => [...qualityLevels].sort(compareQualityLevelsDescending),
    [qualityLevels],
  )
  const activeQualityLabel = formatActiveQualityLabel(activeSource, qualitySelection, qualityLevels)
  const showQualityPicker = activeSource?.type === 'hls' && qualityLevels.length > 1
  const sourceButtonFocused = focusedId === 'player-source-menu'
  const playbackStatusLabel = isEmbedSource ? 'Embed' : playing ? 'Diputar' : 'Pause'

  const clearHideTimer = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    hideTimer.current = null
  }

  const showControls = () => {
    setControlsVisible(true)
    clearHideTimer()

    if (!sourcePickerOpen) {
      hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3000)
    }
  }

  function clearBufferTimeout() {
    if (bufferTimeoutRef.current) window.clearTimeout(bufferTimeoutRef.current)
    bufferTimeoutRef.current = null
  }

  function getCurrentPlaybackPosition() {
    const videoPosition = videoRef.current?.currentTime
    const position = typeof videoPosition === 'number' && Number.isFinite(videoPosition) ? videoPosition : time.current
    return Number.isFinite(position) && position > 0 ? position : 0
  }

  function storeResumePosition() {
    const position = getCurrentPlaybackPosition()
    pendingResumePositionRef.current = position
    return position
  }

  function handlePlayerBufferTimeout() {
    bufferTimeoutRef.current = null

    const video = videoRef.current
    if (!video || video.ended) return

    if (video.readyState >= HAVE_FUTURE_DATA_READY_STATE) {
      setPlayerLoading(false)
      return
    }

    const position = storeResumePosition()
    hlsRef.current?.stopLoad()
    video.pause()
    setPlayerLoading(false)
    setPlayerError(
      `Buffer timeout setelah ${PLAYER_BUFFER_TIMEOUT_MS / 1000} detik. Retry akan lanjut dari ${formatTime(position)}.`,
    )
  }

  function startBufferTimeout() {
    clearBufferTimeout()
    bufferTimeoutRef.current = window.setTimeout(handlePlayerBufferTimeout, PLAYER_BUFFER_TIMEOUT_MS)
  }

  function retryPlayback() {
    storeResumePosition()
    clearBufferTimeout()
    setPlayerError(null)
    setPlayerLoading(true)
    setQualityLevels([])

    const video = videoRef.current
    if (video) {
      destroyPlayer(hlsRef.current, video)
      hlsRef.current = null
    }

    void stream.retry()
  }

  function applyPendingResumePosition(video: HTMLVideoElement) {
    const position = pendingResumePositionRef.current
    if (position === null) return

    if (!Number.isFinite(position) || position <= 0) {
      pendingResumePositionRef.current = null
      return
    }

    if (video.readyState < HAVE_METADATA_READY_STATE) return

    try {
      const targetTime = clampPlaybackPosition(position, video.duration)
      if (Math.abs(video.currentTime - targetTime) > 0.5) video.currentTime = targetTime
      pendingResumePositionRef.current = null
    } catch {
      // Some HLS streams reject seeks until more metadata is available. Try again on the next readiness event.
    }
  }

  const openSourcePicker = () => {
    if (!playableSources.length) return

    setControlsVisible(true)
    clearHideTimer()
    setSourcePickerOpen(true)
    setFocusedId(`player-source-${activeSourceIndex}`)
  }

  const closeSourcePicker = () => {
    setSourcePickerOpen(false)
    setControlsVisible(true)
    clearHideTimer()
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3000)
    setFocusedId('player-source-menu')
  }

  const togglePlay = () => {
    if (isEmbedSource) return

    const video = videoRef.current
    if (!video) return
    showControls()

    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
  }

  const seekBy = (seconds: number) => {
    if (isEmbedSource) return

    const video = videoRef.current
    if (!video) return
    showControls()

    const maxTime = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Number.POSITIVE_INFINITY
    const nextTime = Math.min(Math.max(0, video.currentTime + seconds), maxTime)
    video.currentTime = nextTime

    const previous = seekFeedbackRef.current
    const canAccumulate = previous && Math.sign(previous.seconds) === Math.sign(seconds)
    const feedback = {
      seconds: canAccumulate ? previous.seconds + seconds : seconds,
      targetTime: nextTime,
    }

    seekFeedbackRef.current = feedback
    setSeekFeedback(feedback)

    if (seekFeedbackTimer.current) window.clearTimeout(seekFeedbackTimer.current)
    seekFeedbackTimer.current = window.setTimeout(() => {
      seekFeedbackRef.current = null
      setSeekFeedback(null)
    }, 900)
  }

  const selectSource = (index: number) => {
    if (index === activeSourceIndex) return

    pendingResumePositionRef.current = null
    clearBufferTimeout()
    setPlayerError(null)
    setQualityLevels([])
    setQualitySelection('highest')
    setActiveSourceIndex(index)
    setFocusedId(`player-source-${index}`)
    setControlsVisible(true)
    clearHideTimer()
  }

  const selectQuality = (selection: Exclude<QualitySelection, 'highest'>) => {
    const hls = hlsRef.current

    setQualitySelection(selection)
    if (hls) {
      hls.currentLevel = selection === 'auto' ? -1 : selection
    }

    setControlsVisible(true)
    clearHideTimer()
  }

  const moveToControlsButton = () => {
    setFocusedId('player-source-menu')
  }

  const moveHorizontally = (direction: 'LEFT' | 'RIGHT') => {
    if (sourcePickerOpen) {
      showControls()
      moveFocus(direction)
      return
    }

    if (focusedId === PLAYER_PROGRESS_FOCUS_ID) {
      seekBy(direction === 'LEFT' ? -10 : 10)
      return
    }

    showControls()
    moveFocus(direction)
  }

  useRemote({
    UP: () => {
      showControls()
      if (!sourcePickerOpen && sourceButtonFocused) {
        setFocusedId(PLAYER_PROGRESS_FOCUS_ID)
        return
      }

      moveFocus('UP')
    },
    DOWN: () => {
      showControls()
      if (!sourcePickerOpen && focusedId === PLAYER_PROGRESS_FOCUS_ID) {
        moveToControlsButton()
        return
      }

      moveFocus('DOWN')
    },
    LEFT: () => moveHorizontally('LEFT'),
    RIGHT: () => moveHorizontally('RIGHT'),
    ENTER: () => {
      showControls()
      if (controlsVisible || sourcePickerOpen) activateFocused()
    },
    PLAY: () => {
      if (isEmbedSource) return
      showControls()
      void videoRef.current?.play()
    },
    PAUSE: () => {
      if (isEmbedSource) return
      showControls()
      videoRef.current?.pause()
    },
    STOP: onBack,
    BACK: () => {
      if (sourcePickerOpen) {
        closeSourcePicker()
        return
      }

      onBack()
    },
    RW: () => seekBy(-10),
    FF: () => seekBy(10),
    GREEN: () => {
      if (sourcePickerOpen) {
        closeSourcePicker()
        return
      }

      openSourcePicker()
    },
  })

  useEffect(() => {
    setActiveSourceIndex(0)
    setQualityLevels([])
    setQualitySelection('highest')
    setSourcePickerOpen(false)
    pendingResumePositionRef.current = null
    clearBufferTimeout()
  }, [episode.id])

  useEffect(() => {
    if (activeSourceIndex < playableSources.length) return
    setActiveSourceIndex(0)
  }, [activeSourceIndex, playableSources.length])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !activeSource) return

    if (activeSource.type === 'embed') {
      setPlayerError(null)
      setPlayerLoading(false)
      setQualityLevels([])
      setQualitySelection('highest')
      setPlaying(false)
      setTime({ current: 0, duration: 0 })
      return
    }

    let disposed = false
    const applyResume = () => {
      if (!disposed) applyPendingResumePosition(video)
    }

    setPlayerError(null)
    setPlayerLoading(true)
    startBufferTimeout()
    setQualityLevels([])
    setQualitySelection('highest')
    video.addEventListener('loadedmetadata', applyResume)
    video.addEventListener('durationchange', applyResume)
    video.addEventListener('canplay', applyResume)
    hlsRef.current = initPlayer(video, activeSource.streamUrl, {
      startPosition: pendingResumePositionRef.current ?? undefined,
      onError: (message) => {
        if (!disposed) {
          clearBufferTimeout()
          setPlayerLoading(false)
          setPlayerError(message)
        }
      },
      onQualityLevels: (levels) => {
        if (disposed) return

        setQualityLevels(levels)
        setQualitySelection((current) => {
          if (current !== 'highest') return current
          return findHighestQualityLevelIndex(levels) ?? 'highest'
        })
      },
    })
    applyResume()
    void video.play().catch(() => {
      setControlsVisible(true)
    })

    return () => {
      disposed = true
      clearBufferTimeout()
      video.removeEventListener('loadedmetadata', applyResume)
      video.removeEventListener('durationchange', applyResume)
      video.removeEventListener('canplay', applyResume)
      setPlayerLoading(false)
      if (video) destroyPlayer(hlsRef.current, video)
      hlsRef.current = null
    }
  }, [activeSource])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const updateTime = () => setTime({ current: video.currentTime, duration: video.duration || 0 })
    const updatePlaying = () => setPlaying(!video.paused)
    const showPlayerLoading = () => {
      setPlayerLoading(true)
      startBufferTimeout()
    }
    const hidePlayerLoading = () => {
      clearBufferTimeout()
      setPlayerLoading(false)
    }

    video.addEventListener('timeupdate', updateTime)
    video.addEventListener('durationchange', updateTime)
    video.addEventListener('play', updatePlaying)
    video.addEventListener('pause', updatePlaying)
    video.addEventListener('loadstart', showPlayerLoading)
    video.addEventListener('waiting', showPlayerLoading)
    video.addEventListener('stalled', showPlayerLoading)
    video.addEventListener('seeking', showPlayerLoading)
    video.addEventListener('loadeddata', hidePlayerLoading)
    video.addEventListener('canplay', hidePlayerLoading)
    video.addEventListener('playing', hidePlayerLoading)
    video.addEventListener('seeked', hidePlayerLoading)
    video.addEventListener('error', hidePlayerLoading)

    return () => {
      video.removeEventListener('timeupdate', updateTime)
      video.removeEventListener('durationchange', updateTime)
      video.removeEventListener('play', updatePlaying)
      video.removeEventListener('pause', updatePlaying)
      video.removeEventListener('loadstart', showPlayerLoading)
      video.removeEventListener('waiting', showPlayerLoading)
      video.removeEventListener('stalled', showPlayerLoading)
      video.removeEventListener('seeking', showPlayerLoading)
      video.removeEventListener('loadeddata', hidePlayerLoading)
      video.removeEventListener('canplay', hidePlayerLoading)
      video.removeEventListener('playing', hidePlayerLoading)
      video.removeEventListener('seeked', hidePlayerLoading)
      video.removeEventListener('error', hidePlayerLoading)
      clearBufferTimeout()
    }
  }, [])

  useEffect(() => {
    showControls()
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
      clearBufferTimeout()
      if (seekFeedbackTimer.current) window.clearTimeout(seekFeedbackTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!sourcePickerOpen) return

    setControlsVisible(true)
    clearHideTimer()
  }, [sourcePickerOpen])

  useEffect(() => {
    if (!sourcePickerOpen) return

    return registerBackInterceptor(() => {
      closeSourcePicker()
      return true
    })
  }, [registerBackInterceptor, sourcePickerOpen])

  const progress = time.duration > 0 ? (time.current / time.duration) * 100 : 0
  const sourceSummary = activeSource
    ? [formatSourceSummary(activeSource), activeSource.type === 'embed' ? null : activeQualityLabel]
        .filter(Boolean)
        .join(' - ')
    : 'Direct source'

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        className={`h-full w-full bg-black object-contain ${isEmbedSource ? 'hidden' : ''}`}
        playsInline
      />

      {isEmbedSource ? (
        <iframe
          key={activeSource.streamUrl}
          src={formatEmbedSourceUrl(activeSource.streamUrl)}
          title={activeSource.label}
          className="absolute inset-0 h-full w-full border-0 bg-black"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
        />
      ) : null}

      {stream.loading ? (
        <div className="absolute inset-0 bg-black">
          <LoadingSpinner label="Memuat stream" />
        </div>
      ) : null}

      {playerLoading && !stream.loading && !playerError && !isEmbedSource ? (
        <div className="pointer-events-none absolute bottom-8 right-8 z-20 flex h-16 w-16 items-center justify-center rounded-full bg-black/70 shadow-2xl ring-1 ring-white/15">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-white/25 border-t-purple-500" />
        </div>
      ) : null}

      {(stream.error || playerError || (!stream.loading && stream.data && !activeSource)) ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 p-12">
          <div className="max-w-3xl rounded-md border border-red-400/60 bg-red-950/60 p-8">
            <h1 className="text-4xl font-black">Stream gagal</h1>
            <p className="mt-4 text-2xl text-red-100">
              {stream.error ?? playerError ?? 'Tidak ada source stream.'}
            </p>
            <div className="mt-8 flex gap-4">
              <FocusableItem
                focusId="player-retry"
                focusedId={focusedId}
                onFocus={setFocusedId}
                onEnter={retryPlayback}
                className="rounded bg-white px-6 py-3 text-xl font-black text-black outline-none transition-transform"
              >
                Retry
              </FocusableItem>
              <FocusableItem
                focusId="player-back"
                focusedId={focusedId}
                onFocus={setFocusedId}
                onEnter={onBack}
                className="rounded bg-white/10 px-6 py-3 text-xl font-black text-white outline-none transition-transform"
              >
                Back
              </FocusableItem>
            </div>
          </div>
        </div>
      ) : null}

      {seekFeedback ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="min-w-[320px] rounded-md border border-white/15 bg-black/75 px-10 py-8 text-center shadow-2xl">
            <p className="text-2xl font-black uppercase tracking-[0.25em] text-cyan">
              {seekFeedback.seconds > 0 ? 'Maju' : 'Mundur'}
            </p>
            <p className="mt-2 text-7xl font-black text-white">
              {seekFeedback.seconds > 0 ? '+' : '-'}
              {Math.abs(seekFeedback.seconds)}s
            </p>
            <p className="mt-3 text-2xl font-bold text-gray-300">{formatTime(seekFeedback.targetTime)}</p>
          </div>
        </div>
      ) : null}

      {sourcePickerOpen && playableSources.length ? (
        <div className="absolute inset-0 z-40 bg-black/50 px-12 py-10">
          <div className="absolute bottom-44 right-12 w-[calc(100vw-6rem)] max-w-[920px] rounded-md border border-white/15 bg-[#11111c]/95 p-6 shadow-2xl">
            <div className="grid gap-6 md:grid-cols-[1.25fr_0.9fr]">
              <section>
                <h2 className="mb-4 text-2xl font-black text-white">Source</h2>
                <div className="grid max-h-[42vh] gap-3 overflow-y-auto pr-2">
                  {playableSources.map((source, index) => {
                    const active = index === activeSourceIndex

                    return (
                      <FocusableItem
                        key={source.streamUrl}
                        focusId={`player-source-${index}`}
                        focusedId={focusedId}
                        onFocus={setFocusedId}
                        onEnter={() => selectSource(index)}
                        className={sourceButtonClass(active)}
                      >
                        <span className="block truncate text-left text-xl font-black">{source.label}</span>
                        <span
                          className={`mt-1 block truncate text-left text-base ${
                            active ? 'text-black/70' : 'text-gray-300'
                          }`}
                        >
                          {source.detailLabel}
                        </span>
                      </FocusableItem>
                    )
                  })}
                </div>
              </section>

              <section>
                <h2 className="mb-4 text-2xl font-black text-white">Quality</h2>
                {showQualityPicker ? (
                  <div className="grid gap-3">
                    <FocusableItem
                      focusId="player-quality-auto"
                      focusedId={focusedId}
                      onFocus={setFocusedId}
                      onEnter={() => selectQuality('auto')}
                      className={qualityButtonClass(qualitySelection === 'auto')}
                    >
                      Auto
                    </FocusableItem>
                    {sortedQualityLevels.map((level) => (
                      <FocusableItem
                        key={level.index}
                        focusId={`player-quality-${level.index}`}
                        focusedId={focusedId}
                        onFocus={setFocusedId}
                        onEnter={() => selectQuality(level.index)}
                        className={qualityButtonClass(isQualitySelected(qualitySelection, level, qualityLevels))}
                      >
                        {level.label}
                      </FocusableItem>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-md border border-white/10 bg-white/5 px-5 py-4 text-xl font-bold text-gray-300">
                    {activeSource?.type === 'hls' ? activeQualityLabel : 'MP4'}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      ) : null}

      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black via-black/80 to-transparent px-12 pb-10 pt-28 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <p className="mb-3 text-xl font-bold text-cyan">{detail.title}</p>
        <h1 className="mb-8 max-w-[1500px] truncate text-4xl font-black">
          Episode {episode.number} - {episode.title}
        </h1>
        <FocusableItem
          focusId={PLAYER_PROGRESS_FOCUS_ID}
          focusedId={focusedId}
          onFocus={setFocusedId}
          onEnter={togglePlay}
          ariaLabel="Video progress"
          className="mb-6 block w-full rounded-full bg-transparent p-0 outline-none transition-transform"
        >
          <span className="block h-4 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full rounded-full bg-purple-500" style={{ width: `${progress}%` }} />
          </span>
        </FocusableItem>
        <div className="flex items-center justify-between gap-8">
          <div className="flex min-w-0 items-center gap-5">
            <FocusableItem
              focusId="player-source-menu"
              focusedId={focusedId}
              onFocus={setFocusedId}
              onEnter={sourcePickerOpen ? closeSourcePicker : openSourcePicker}
              disabled={!playableSources.length}
              className="min-w-[180px] rounded bg-white/10 px-7 py-4 text-2xl font-black text-white outline-none transition-transform"
            >
              Source
            </FocusableItem>
            <div className="flex min-w-[150px] items-center gap-3 rounded bg-white/10 px-5 py-4 text-2xl font-black text-white">
              <span
                className={`h-3 w-3 rounded-full ${!isEmbedSource && playing ? 'bg-cyan' : 'bg-white/45'}`}
                aria-hidden="true"
              />
              <span>{playbackStatusLabel}</span>
            </div>
            <p className="shrink-0 text-2xl font-bold text-gray-200">
              {formatTime(time.current)} / {formatTime(time.duration)}
            </p>
          </div>
          <p className="min-w-0 max-w-[48%] truncate text-right text-xl font-bold text-gray-300">{sourceSummary}</p>
        </div>
      </div>
    </main>
  )
}

interface SeekFeedback {
  seconds: number
  targetTime: number
}

type PlayableType = 'hls' | 'mp4' | 'embed'
type QualitySelection = 'highest' | 'auto' | number

interface PlayableSource {
  streamUrl: string
  type: PlayableType
  label: string
  detailLabel: string
}

function getPlayableSources(data: StreamResponse | null): PlayableSource[] {
  if (!data) return []

  const sources: PlayableSource[] = []
  const seenSources = new Set<string>()

  data.sources?.forEach((source) => {
    addPlayableSource(sources, seenSources, {
      streamUrl: source.streamUrl,
      type: getPlayableType(source.type, source.streamUrl),
      name: source.name,
      quality: source.quality,
    })
  })

  if (!sources.some((source) => source.streamUrl === data.streamUrl)) {
    addPlayableSource(sources, seenSources, {
      streamUrl: data.streamUrl,
      type: getPlayableType(data.type, data.streamUrl),
      name: 'Utama',
      quality: data.type.toUpperCase(),
    })
  }

  return sources
}

function addPlayableSource(
  sources: PlayableSource[],
  seenSources: Set<string>,
  source: {
    streamUrl?: string
    type: PlayableType | null
    name?: string
    quality?: string
  },
) {
  const streamUrl = source.streamUrl?.trim()
  if (!streamUrl || !source.type) return

  const label = normalizeSourceLabel(source.name) || `Source ${sources.length + 1}`
  const sourceKey = `${source.type}:${streamUrl}`
  if (seenSources.has(sourceKey)) return

  seenSources.add(sourceKey)
  const detailLabel = [source.quality?.trim(), source.type.toUpperCase()].filter(Boolean).join(' - ')

  sources.push({
    streamUrl,
    type: source.type,
    label,
    detailLabel: detailLabel || source.type.toUpperCase(),
  })
}

function getPlayableType(
  type: StreamResponse['type'] | StreamSource['type'],
  streamUrl: string,
): PlayableType | null {
  if (type === 'hls' || type === 'mp4' || type === 'embed') return type
  if (isHlsUrl(streamUrl)) return 'hls'
  if (/\.mp4(?:[?#]|$)/i.test(streamUrl)) return 'mp4'
  return null
}

function compareQualityLevelsDescending(a: HlsQualityLevel, b: HlsQualityLevel) {
  const height = (b.height ?? 0) - (a.height ?? 0)
  if (height !== 0) return height

  const pixels = (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0)
  if (pixels !== 0) return pixels

  const bitrate = (b.bitrate ?? 0) - (a.bitrate ?? 0)
  if (bitrate !== 0) return bitrate

  return b.index - a.index
}

function formatActiveQualityLabel(
  activeSource: PlayableSource | null,
  selection: QualitySelection,
  levels: HlsQualityLevel[],
): string {
  if (!activeSource) return 'Unknown'
  if (activeSource.type === 'mp4') return 'MP4'
  if (activeSource.type === 'embed') return 'Embed'
  if (selection === 'auto') return 'Auto'

  const selectedLevel =
    typeof selection === 'number'
      ? levels.find((level) => level.index === selection)
      : levels.find((level) => level.index === findHighestQualityLevelIndex(levels))

  if (selectedLevel) return selection === 'highest' ? `Highest ${selectedLevel.label}` : selectedLevel.label
  return selection === 'highest' ? 'Highest' : 'HLS'
}

function formatSourceSummary(source: PlayableSource): string {
  return [source.label, source.detailLabel].filter(Boolean).join(' - ')
}

function normalizeSourceLabel(value: string | undefined): string {
  const label = value?.trim() ?? ''
  if (/^ok(?:ru|\.ru)$/i.test(label)) return 'OK.ru'
  return label
}

function formatEmbedSourceUrl(value: string): string {
  try {
    const url = new URL(value)
    if (/ok\.ru|odnoklassniki/i.test(url.hostname)) {
      url.hostname = 'ok.ru'
      url.protocol = 'https:'
      url.pathname = url.pathname.replace(/^\/video\//i, '/videoembed/')
      url.searchParams.set('autoplay', '1')
    }

    return url.toString()
  } catch {
    return value
  }
}

function isQualitySelected(
  selection: QualitySelection,
  level: HlsQualityLevel,
  levels: HlsQualityLevel[],
): boolean {
  if (selection === 'auto') return false
  if (typeof selection === 'number') return selection === level.index
  return findHighestQualityLevelIndex(levels) === level.index
}

function sourceButtonClass(active: boolean): string {
  return [
    'min-h-[74px] rounded-md px-5 py-4 outline-none transition-transform',
    active ? 'bg-white text-black' : 'bg-white/10 text-white',
  ].join(' ')
}

function qualityButtonClass(active: boolean): string {
  return [
    'min-h-[58px] rounded-md px-5 py-3 text-left text-xl font-black outline-none transition-transform',
    active ? 'bg-white text-black' : 'bg-white/10 text-white',
  ].join(' ')
}

function formatTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '00:00'

  const total = Math.floor(value)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function clampPlaybackPosition(position: number, duration: number) {
  if (!Number.isFinite(position) || position <= 0) return 0
  if (!Number.isFinite(duration) || duration <= 0) return position

  return Math.min(position, Math.max(0, duration - 0.5))
}
