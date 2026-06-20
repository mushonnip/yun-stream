import { useEffect, useMemo } from 'react'
import { EpisodeItem } from '../components/EpisodeItem'
import { ErrorMessage } from '../components/ErrorMessage'
import { FocusableItem } from '../components/FocusableItem'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useApi } from '../hooks/useApi'
import { useFocus } from '../hooks/useFocus'
import { useRemote } from '../hooks/useRemote'
import { api } from '../lib/api'
import type { AnimeDetail, AnimeItem, Episode } from '../types/api'

interface DetailScreenProps {
  anime: AnimeItem
  onBack: () => void
  onPlay: (detail: AnimeDetail, episode: Episode) => void
}

export function DetailScreen({ anime, onBack, onPlay }: DetailScreenProps) {
  const { focusedId, setFocusedId, moveFocus, activateFocused } = useFocus('detail-back')
  const detail = useApi(() => api.detail(anime.slug), [anime.slug])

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

  useEffect(() => {
    if (latestEpisodeFocusId) setFocusedId(latestEpisodeFocusId)
  }, [latestEpisodeFocusId, setFocusedId])

  return (
    <main className="min-h-screen bg-ink text-white">
      <div className="scanline-bg min-h-screen px-12 py-10">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-xl font-black uppercase tracking-[0.35em] text-cyan">Detail</p>
            <h1 className="mt-2 max-w-[1200px] truncate text-5xl font-black">{anime.title}</h1>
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
                  <div className="mb-5 inline-flex rounded bg-purple-600 px-4 py-2 text-xl font-black uppercase">
                    {detail.data.status}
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
            </section>

            <section className="min-h-0 overflow-hidden rounded-md border border-white/10 bg-white/5">
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
                <h2 className="text-3xl font-black">Episodes</h2>
                <p className="text-xl text-gray-300">{episodes.length} episode</p>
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
