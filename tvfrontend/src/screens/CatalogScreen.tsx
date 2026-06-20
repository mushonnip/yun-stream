import { useCallback, useEffect, useMemo, useState } from 'react'
import { ErrorMessage } from '../components/ErrorMessage'
import { FocusableItem } from '../components/FocusableItem'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { PosterCard } from '../components/PosterCard'
import { useApi } from '../hooks/useApi'
import { useFocus } from '../hooks/useFocus'
import { useRemote } from '../hooks/useRemote'
import { api, API_BASE_URL } from '../lib/api'
import type { AnimeItem } from '../types/api'

interface CatalogScreenProps {
  rememberedFocusId: string | null
  onFocusChange: (focusId: string) => void
  onSearch: () => void
  onSelect: (anime: AnimeItem) => void
}

export function CatalogScreen({ rememberedFocusId, onFocusChange, onSearch, onSelect }: CatalogScreenProps) {
  const [page, setPage] = useState(1)
  const [activeGenre, setActiveGenre] = useState<string | undefined>()
  const { focusedId, setFocusedId, moveFocus, activateFocused } = useFocus(rememberedFocusId ?? undefined)
  const catalog = useApi(() => api.catalog(page, activeGenre), [page, activeGenre])
  const genres = useApi(() => api.genres(), [])

  const catalogItems = useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const genreTabs = useMemo(() => ['Semua', ...(genres.data?.genres ?? [])], [genres.data])
  const firstPosterFocusId = catalogItems[0] ? `poster-${catalogItems[0].slug}` : null

  useEffect(() => {
    if (!firstPosterFocusId) return

    setFocusedId((current) => {
      const currentPosterVisible = Boolean(
        current && catalogItems.some((anime) => `poster-${anime.slug}` === current),
      )
      if (currentPosterVisible) return current

      const rememberedPosterVisible = Boolean(
        rememberedFocusId && catalogItems.some((anime) => `poster-${anime.slug}` === rememberedFocusId),
      )

      return rememberedPosterVisible ? rememberedFocusId : firstPosterFocusId
    })
  }, [catalogItems, firstPosterFocusId, rememberedFocusId, setFocusedId])

  useEffect(() => {
    if (focusedId?.startsWith('poster-')) onFocusChange(focusedId)
  }, [focusedId, onFocusChange])

  useRemote({
    UP: () => moveFocus('UP'),
    DOWN: () => moveFocus('DOWN'),
    LEFT: () => moveFocus('LEFT'),
    RIGHT: () => moveFocus('RIGHT'),
    ENTER: activateFocused,
    YELLOW: onSearch,
  })

  const selectGenre = useCallback((genre: string) => {
    setActiveGenre(genre === 'Semua' ? undefined : genre)
    setPage(1)
  }, [])

  return (
    <main className="min-h-screen bg-ink text-white">
      <div className="scanline-bg flex min-h-screen flex-col px-12 py-10">
        <header className="mb-8 flex items-end justify-between gap-8">
          <div>
            <p className="text-xl font-black uppercase tracking-[0.35em] text-cyan">Yun Stream TV</p>
            <h1 className="mt-2 text-6xl font-black leading-none text-white">Anichin</h1>
            <p className="mt-4 text-2xl text-gray-300">Browse donghua dari backend lokal.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="rounded-md border border-white/10 bg-white/5 px-5 py-3 text-right">
              <p className="text-lg text-gray-400">API</p>
              <p className="text-xl font-bold text-white">{API_BASE_URL}</p>
            </div>
            <FocusableItem
              focusId="search-button"
              focusedId={focusedId}
              onFocus={setFocusedId}
              onEnter={onSearch}
              className="rounded-md bg-purple-600 px-8 py-4 text-2xl font-black text-white outline-none transition-transform"
            >
              Search
            </FocusableItem>
          </div>
        </header>

        <section className="mb-8 flex gap-4 overflow-x-auto pb-4">
          {genreTabs.map((genre) => {
            const selected = genre === 'Semua' ? !activeGenre : activeGenre === genre
            return (
              <FocusableItem
                key={genre}
                focusId={`genre-${genre}`}
                focusedId={focusedId}
                onFocus={setFocusedId}
                onEnter={() => selectGenre(genre)}
                className={`shrink-0 rounded-md px-6 py-3 text-xl font-bold outline-none transition-transform ${
                  selected ? 'bg-cyan text-black' : 'bg-white/10 text-white'
                }`}
              >
                {genre}
              </FocusableItem>
            )
          })}
        </section>

        <section className="flex-1">
          {catalog.loading ? <LoadingSpinner label="Memuat katalog" /> : null}

          {catalog.error ? (
            <ErrorMessage
              message={catalog.error}
              focusId="catalog-retry"
              focusedId={focusedId}
              onFocus={setFocusedId}
              onRetry={() => void catalog.retry()}
            />
          ) : null}

          {!catalog.loading && !catalog.error ? (
            <>
              <div className="grid grid-cols-6 gap-6">
                {catalogItems.map((anime) => (
                  <PosterCard
                    key={anime.slug}
                    anime={anime}
                    focusId={`poster-${anime.slug}`}
                    focusedId={focusedId}
                    onFocus={setFocusedId}
                    onSelect={onSelect}
                  />
                ))}
              </div>

              {!catalogItems.length ? (
                <div className="mt-20 text-center text-3xl font-bold text-gray-300">Katalog kosong.</div>
              ) : null}

              <div className="mt-8 flex items-center justify-between">
                <FocusableItem
                  focusId="page-prev"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className="rounded-md bg-white/10 px-6 py-3 text-xl font-bold text-white outline-none transition-transform disabled:opacity-40"
                >
                  Prev
                </FocusableItem>
                <p className="text-2xl font-bold text-gray-300">
                  Page {catalog.data?.page ?? page} / {catalog.data?.totalPages ?? 1}
                </p>
                <FocusableItem
                  focusId="page-next"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={() => setPage((value) => value + 1)}
                  disabled={Boolean(catalog.data && page >= catalog.data.totalPages)}
                  className="rounded-md bg-white/10 px-6 py-3 text-xl font-bold text-white outline-none transition-transform disabled:opacity-40"
                >
                  Next
                </FocusableItem>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </main>
  )
}
