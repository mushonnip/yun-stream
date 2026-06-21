import { useEffect, useMemo, useState } from 'react'
import { EpisodeItem } from '../components/EpisodeItem'
import { ErrorMessage } from '../components/ErrorMessage'
import { FocusableItem } from '../components/FocusableItem'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useApi } from '../hooks/useApi'
import { useFocus } from '../hooks/useFocus'
import { useRemote } from '../hooks/useRemote'
import { api } from '../lib/api'
import type { AnimeDetail, AnimeItem, Episode, TrackerPatchRequest } from '../types/api'

interface DetailScreenProps {
  anime: AnimeItem
  onBack: () => void
  onPlay: (detail: AnimeDetail, episode: Episode) => void
}

export function DetailScreen({ anime, onBack, onPlay }: DetailScreenProps) {
  const [trackerUpdating, setTrackerUpdating] = useState<string | null>(null)
  const [trackerMutationError, setTrackerMutationError] = useState<string | null>(null)
  const { focusedId, setFocusedId, moveFocus, activateFocused } = useFocus('detail-back')
  const detail = useApi(() => api.detail(anime.slug), [anime.slug])
  const trackerSlug = detail.data?.slug ?? null
  const tracker = useApi(
    () => (trackerSlug ? api.tracker(trackerSlug) : Promise.resolve({ enabled: false, record: null })),
    [trackerSlug],
  )

  useRemote({
    UP: () => moveFocus('UP'),
    DOWN: () => moveFocus('DOWN'),
    LEFT: () => moveFocus('LEFT'),
    RIGHT: () => moveFocus('RIGHT'),
    ENTER: activateFocused,
    BACK: onBack,
  })

  const episodes = useMemo(() => {
    return [...(detail.data?.episodes ?? [])].sort((a, b) => b.number - a.number)
  }, [detail.data])
  const latestEpisodeFocusId = episodes[0] ? `episode-${episodes[0].id}` : null
  const trackerRecord = tracker.data?.record ?? null
  const trackerEnabled = Boolean(tracker.data?.enabled)
  const completedEpisodePaths = useMemo(
    () => new Set((trackerRecord?.completedEpisodes ?? []).map(normalizeTrackerPath)),
    [trackerRecord],
  )
  const completedCount = trackerRecord?.completedEpisodes.length ?? 0
  const displayEpisodeTotal = trackerRecord?.totalEpisodes ?? detail.data?.totalEpisodes ?? episodes.length
  const progressTotal = displayEpisodeTotal
  const isFavorite = Boolean(trackerRecord?.isFavorite)

  useEffect(() => {
    if (latestEpisodeFocusId) setFocusedId(latestEpisodeFocusId)
  }, [latestEpisodeFocusId, setFocusedId])

  const updateTracker = async (patch: TrackerPatchRequest, updatingId: string) => {
    if (!detail.data || !trackerEnabled) return

    setTrackerUpdating(updatingId)
    setTrackerMutationError(null)

    try {
      await api.updateTracker(detail.data.slug, {
        title: detail.data.title,
        totalEpisodes: detail.data.totalEpisodes ?? detail.data.episodes.length,
        ...patch,
      })
      await tracker.retry()
    } catch (err) {
      setTrackerMutationError(err instanceof Error ? err.message : 'Tracker update failed')
    } finally {
      setTrackerUpdating(null)
    }
  }

  return (
    <main className="min-h-screen bg-ink text-white">
      <div className="scanline-bg min-h-screen px-12 py-10">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-xl font-black uppercase tracking-[0.35em] text-cyan">Detail</p>
            <h1 className="mt-2 max-w-[1200px] truncate text-5xl font-black">{detail.data?.title ?? anime.title}</h1>
          </div>
          <FocusableItem
            focusId="detail-back"
            focusedId={focusedId}
            onFocus={setFocusedId}
            onEnter={onBack}
            className="rounded-md bg-white/10 px-6 py-3 text-xl font-bold outline-none transition-transform"
          >
            Back
          </FocusableItem>
        </header>

        {detail.loading ? <LoadingSpinner label="Memuat detail" /> : null}

        {detail.error ? (
          <ErrorMessage
            message={detail.error}
            focusId="detail-retry"
            focusedId={focusedId}
            onFocus={setFocusedId}
            onRetry={() => void detail.retry()}
          />
        ) : null}

        {detail.data ? (
          <div className="grid h-[850px] grid-cols-[40%_60%] gap-10">
            <section className="min-h-0 overflow-y-auto pr-2">
              <div className="grid grid-cols-[320px_1fr] gap-8">
                <img
                  src={detail.data.poster}
                  alt=""
                  className="aspect-[2/3] w-full rounded-md bg-rail object-cover shadow-2xl"
                />
                <div>
                  <div className="mb-5 flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded bg-purple-600 px-4 py-2 text-xl font-black uppercase">
                      {detail.data.status}
                    </div>
                    {trackerEnabled ? (
                      <FocusableItem
                        focusId="detail-favorite"
                        focusedId={focusedId}
                        onFocus={setFocusedId}
                        onEnter={() => void updateTracker({ isFavorite: !isFavorite }, 'favorite')}
                        disabled={trackerUpdating === 'favorite'}
                        className={`rounded px-4 py-2 text-xl font-black outline-none transition-transform ${
                          isFavorite ? 'bg-amber-300 text-black' : 'bg-white/10 text-white'
                        }`}
                      >
                        {trackerUpdating === 'favorite' ? '...' : isFavorite ? 'Favorit' : 'Favorite'}
                      </FocusableItem>
                    ) : (
                      <span className="rounded bg-white/10 px-4 py-2 text-lg font-bold text-gray-300">
                        {tracker.loading ? 'Tracker...' : 'Tracker off'}
                      </span>
                    )}
                  </div>
                  <h2 className="text-4xl font-black leading-tight">{detail.data.title}</h2>
                  <div className="mt-5 flex flex-wrap gap-3">
                    {detail.data.genres.map((genre) => (
                      <span key={genre} className="rounded bg-white/10 px-4 py-2 text-lg font-bold text-gray-200">
                        {genre}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-8 text-xl leading-9 text-gray-300">{detail.data.synopsis || 'Tidak ada sinopsis.'}</p>
              {tracker.error || trackerMutationError ? (
                <p className="mt-5 rounded-md border border-amber-300/30 bg-amber-500/10 px-4 py-3 text-lg font-bold text-amber-100">
                  Tracker: {trackerMutationError ?? tracker.error}
                </p>
              ) : null}
            </section>

            <section className="min-h-0 overflow-hidden rounded-md border border-white/10 bg-white/5">
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
                <h2 className="text-3xl font-black">Episodes</h2>
                <div className="text-right">
                  <p className="text-xl text-gray-300">{displayEpisodeTotal} episode</p>
                  {trackerEnabled ? (
                    <p className="mt-1 text-lg font-bold text-cyan">
                      {completedCount}/{progressTotal || episodes.length} selesai
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="h-[770px] space-y-4 overflow-y-auto p-6">
                {episodes.map((episode) => (
                  <EpisodeItem
                    key={episode.id}
                    episode={episode}
                    focusId={`episode-${episode.id}`}
                    focusedId={focusedId}
                    onFocus={setFocusedId}
                    onSelect={(selected) => {
                      if (detail.data) onPlay(detail.data, selected)
                    }}
                    completed={completedEpisodePaths.has(normalizeTrackerPath(episode.url))}
                    trackerEnabled={trackerEnabled}
                    completionDisabled={trackerUpdating === `episode-${episode.id}`}
                    onToggleCompleted={(selected, completed) => {
                      void updateTracker(
                        {
                          episodeUrl: selected.url,
                          completed,
                        },
                        `episode-${selected.id}`,
                      )
                    }}
                  />
                ))}
                {!episodes.length ? (
                  <div className="p-10 text-center text-3xl font-bold text-gray-300">Episode kosong.</div>
                ) : null}
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  )
}

function normalizeTrackerPath(value: string): string {
  try {
    const url = new URL(value, window.location.origin)
    url.hash = ''
    return `${url.pathname}${url.search}`
  } catch {
    const clean = value.trim().replace(/#.*$/, '')
    return clean.startsWith('/') ? clean : `/${clean}`
  }
}
