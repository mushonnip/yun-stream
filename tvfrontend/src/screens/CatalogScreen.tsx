import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ErrorMessage } from '../components/ErrorMessage'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useApi } from '../hooks/useApi'
import { useRemote } from '../hooks/useRemote'
import { api, API_BASE_URL } from '../lib/api'
import type { AnimeItem } from '../types/api'

type CatalogFocus = 'catalog' | 'refresh' | 'search' | 'previous' | 'next'

interface CatalogScreenProps {
  rememberedFocusId: string | null
  onFocusChange: (focusId: string) => void
  onSearch: () => void
  onSelect: (anime: AnimeItem) => void
}

export function CatalogScreen({ rememberedFocusId, onFocusChange, onSearch, onSelect }: CatalogScreenProps) {
  const [page, setPage] = useState(1)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [activeFocus, setActiveFocus] = useState<CatalogFocus>('catalog')
  const [focusedId, setFocusedId] = useState<string | null>('catalog-retry')
  const catalog = useApi(() => api.catalog(page), [page])

  const catalogItems = useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const hasPreviousPage = Boolean(catalog.data?.hasPreviousPage)
  const hasNextPage = Boolean(catalog.data?.hasNextPage)
  const rememberedIndex = useMemo(() => {
    if (!rememberedFocusId) return -1
    return catalogItems.findIndex((anime) => `poster-${anime.slug}` === rememberedFocusId)
  }, [catalogItems, rememberedFocusId])
  const renderedSelectedIndex = catalogItems.length ? Math.min(selectedIndex, catalogItems.length - 1) : 0
  const selectedAnime = catalogItems[renderedSelectedIndex] ?? catalogItems[0] ?? null
  const selectedPosition = catalogItems.length ? renderedSelectedIndex + 1 : 0
  const railItems = useMemo(() => {
    const items = catalogItems.map((anime, index) => ({ anime, index }))
    return [...items.slice(renderedSelectedIndex + 1), ...items.slice(0, renderedSelectedIndex)]
  }, [catalogItems, renderedSelectedIndex])

  useLayoutEffect(() => {
    if (!catalogItems.length) {
      setSelectedIndex(0)
      return
    }

    setSelectedIndex((current) => {
      if (rememberedIndex >= 0) return rememberedIndex
      return Math.min(current, catalogItems.length - 1)
    })
  }, [catalogItems, rememberedIndex])

  useEffect(() => {
    if (selectedAnime) onFocusChange(`poster-${selectedAnime.slug}`)
  }, [onFocusChange, selectedAnime])

  useEffect(() => {
    if (activeFocus === 'previous' && !hasPreviousPage) setActiveFocus('catalog')
    if (activeFocus === 'next' && !hasNextPage) setActiveFocus('catalog')
  }, [activeFocus, hasNextPage, hasPreviousPage])

  const goToPreviousPage = useCallback(() => {
    if (!hasPreviousPage) return
    setPage((value) => Math.max(1, value - 1))
    setSelectedIndex(0)
    setActiveFocus('catalog')
  }, [hasPreviousPage])

  const goToNextPage = useCallback(() => {
    if (!hasNextPage) return
    setPage((value) => value + 1)
    setSelectedIndex(0)
    setActiveFocus('catalog')
  }, [hasNextPage])

  const moveSelection = useCallback((direction: -1 | 1) => {
    setSelectedIndex((current) => {
      if (!catalogItems.length) return 0
      const next = current + direction
      return Math.max(0, Math.min(next, catalogItems.length - 1))
    })
  }, [catalogItems.length])

  const activateSelected = useCallback(() => {
    if (catalog.error) {
      void catalog.retry()
      return
    }

    if (selectedAnime) onSelect(selectedAnime)
  }, [catalog, onSelect, selectedAnime])

  const activateFocused = useCallback(() => {
    if (activeFocus === 'previous') {
      goToPreviousPage()
      return
    }

    if (activeFocus === 'next') {
      goToNextPage()
      return
    }

    if (activeFocus === 'refresh') {
      void catalog.retry()
      return
    }

    if (activeFocus === 'search') {
      onSearch()
      return
    }

    activateSelected()
  }, [activateSelected, activeFocus, catalog, goToNextPage, goToPreviousPage, onSearch])

  useRemote({
    UP: () => {
      if (activeFocus === 'previous' || activeFocus === 'next') {
        setActiveFocus('catalog')
        return
      }

      setActiveFocus('refresh')
    },
    DOWN: () => {
      if (activeFocus === 'refresh' || activeFocus === 'search') {
        setActiveFocus('catalog')
        return
      }

      if (activeFocus === 'catalog') {
        if (hasPreviousPage) setActiveFocus('previous')
        else if (hasNextPage) setActiveFocus('next')
      }
    },
    LEFT: () => {
      if (activeFocus === 'catalog') moveSelection(-1)
      if (activeFocus === 'search') setActiveFocus('refresh')
      if (activeFocus === 'next' && hasPreviousPage) setActiveFocus('previous')
    },
    RIGHT: () => {
      if (activeFocus === 'catalog') moveSelection(1)
      if (activeFocus === 'refresh') setActiveFocus('search')
      if (activeFocus === 'previous' && hasNextPage) setActiveFocus('next')
    },
    ENTER: activateFocused,
    RW: goToPreviousPage,
    FF: goToNextPage,
    GREEN: () => void catalog.retry(),
    YELLOW: onSearch,
  })

  return (
    <main className="min-h-screen bg-ink text-white">
      <div className="scanline-bg flex min-h-screen flex-col px-12 py-8">
        <header className="mb-6 flex items-end justify-between gap-8">
          <div>
            <p className="text-xl font-black uppercase tracking-[0.35em] text-cyan">Yun Stream TV</p>
            <h1 className="mt-2 text-5xl font-black leading-none text-white">Anichin</h1>
            <p className="mt-3 text-2xl text-gray-300">Browse donghua dari backend lokal.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="rounded-md border border-white/10 bg-white/5 px-5 py-3 text-right">
              <p className="text-lg text-gray-400">API</p>
              <p className="text-xl font-bold text-white">{API_BASE_URL}</p>
            </div>
            <button
              type="button"
              tabIndex={activeFocus === 'refresh' ? 0 : -1}
              onFocus={() => setActiveFocus('refresh')}
              onMouseEnter={() => setActiveFocus('refresh')}
              onClick={() => void catalog.retry()}
              className={`rounded-md bg-white/10 px-6 py-4 text-xl font-black text-white outline-none transition hover:bg-white/20 ${
                activeFocus === 'refresh' ? 'scale-105 ring-2 ring-purple-500' : ''
              }`}
            >
              Refresh
            </button>
            <button
              type="button"
              tabIndex={activeFocus === 'search' ? 0 : -1}
              onFocus={() => setActiveFocus('search')}
              onMouseEnter={() => setActiveFocus('search')}
              onClick={onSearch}
              className={`rounded-md bg-purple-600 px-8 py-4 text-xl font-black text-white outline-none transition hover:bg-purple-500 ${
                activeFocus === 'search' ? 'scale-105 ring-2 ring-purple-500' : ''
              }`}
            >
              Search
            </button>
          </div>
        </header>

        <section className="min-h-0 flex-1">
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
              <div className="flex min-h-0 flex-1 gap-8">
                {selectedAnime ? (
                  <aside className="w-[36rem] shrink-0">
                    <div
                      className={`relative h-[720px] overflow-hidden rounded-md bg-panel shadow-2xl transition ${
                        activeFocus === 'catalog' ? 'ring-4 ring-purple-500' : 'ring-0'
                      }`}
                      style={{
                        boxShadow:
                          activeFocus === 'catalog'
                            ? '0 0 0 4px rgba(139, 92, 246, 0.45), 0 0 34px rgba(103, 232, 249, 0.22)'
                            : undefined,
                      }}
                    >
                      {selectedAnime.poster ? (
                        <img src={selectedAnime.poster} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center px-8 text-center text-3xl font-bold text-gray-400">
                          No poster
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-8">
                        <div className="mb-4 inline-flex rounded bg-purple-600 px-4 py-2 text-xl font-black uppercase tracking-wide">
                          {formatStatus(selectedAnime.status)}
                        </div>
                        <h2 className="line-clamp-2 text-5xl font-black leading-tight text-white">
                          {selectedAnime.title}
                        </h2>
                        {selectedAnime.latestEpisode ? (
                          <p className="mt-4 text-2xl font-bold text-cyan">{selectedAnime.latestEpisode}</p>
                        ) : null}
                      </div>
                    </div>
                  </aside>
                ) : null}

                <div className="flex h-[720px] min-w-0 flex-1 flex-col">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-2xl font-bold text-gray-300">
                      {selectedPosition} / {catalogItems.length}
                    </p>
                    <p className="text-xl font-bold uppercase tracking-[0.25em] text-cyan">
                      {catalogItems.length} judul
                    </p>
                  </div>

                  <div className="flex min-h-0 flex-1 items-center gap-6 overflow-x-auto overflow-y-hidden pb-5 pr-8">
                    <div className="relative h-full w-full overflow-hidden">
                      <div className="flex h-full items-center gap-6 transition-transform duration-300 ease-out">
                        {railItems.map(({ anime, index }) => {
                          return (
                            <button
                              key={anime.slug}
                              type="button"
                              aria-label={`Open ${anime.title}`}
                              tabIndex={-1}
                              onMouseEnter={() => setSelectedIndex(index)}
                              onClick={() => onSelect(anime)}
                              className="relative w-[240px] shrink-0 scale-95 overflow-hidden rounded-md bg-panel text-left opacity-55 shadow-xl outline-none transition duration-300 hover:opacity-80"
                            >
                              <div className="aspect-[2/3] w-full overflow-hidden bg-rail">
                                {anime.poster ? (
                                  <img src={anime.poster} alt="" className="h-full w-full object-cover" loading="lazy" />
                                ) : (
                                  <div className="flex h-full items-center justify-center px-4 text-center text-lg text-gray-400">
                                    No poster
                                  </div>
                                )}
                              </div>
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-4">
                                <div className="mb-2 inline-flex rounded bg-purple-600 px-3 py-1 text-lg font-bold uppercase tracking-wide text-white">
                                  {formatStatus(anime.status)}
                                </div>
                                <h3 className="line-clamp-2 min-h-[3.2rem] text-xl font-bold leading-tight text-white">
                                  {anime.title}
                                </h3>
                                {anime.latestEpisode ? (
                                  <p className="mt-2 text-lg font-semibold text-cyan">{anime.latestEpisode}</p>
                                ) : null}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  {!catalogItems.length ? (
                    <div className="mt-20 text-center text-3xl font-bold text-gray-300">Katalog kosong.</div>
                  ) : null}

                  {hasPreviousPage || hasNextPage ? (
                    <div className="mt-4 grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-6 pb-1">
                      {hasPreviousPage ? (
                        <button
                          type="button"
                          tabIndex={activeFocus === 'previous' ? 0 : -1}
                          onFocus={() => setActiveFocus('previous')}
                          onMouseEnter={() => setActiveFocus('previous')}
                          onClick={goToPreviousPage}
                          className={`justify-self-start rounded-md bg-white/10 px-6 py-3 text-xl font-black text-white outline-none transition hover:bg-white/20 ${
                            activeFocus === 'previous' ? 'scale-105 ring-2 ring-purple-500' : ''
                          }`}
                        >
                          Sebelumnya
                        </button>
                      ) : (
                        <div />
                      )}

                      <p className="rounded-md border border-white/10 bg-white/5 px-5 py-3 text-xl font-black text-gray-200">
                        Page {catalog.data?.page ?? page}
                      </p>

                      {hasNextPage ? (
                        <button
                          type="button"
                          tabIndex={activeFocus === 'next' ? 0 : -1}
                          onFocus={() => setActiveFocus('next')}
                          onMouseEnter={() => setActiveFocus('next')}
                          onClick={goToNextPage}
                          className={`justify-self-end rounded-md bg-white/10 px-6 py-3 text-xl font-black text-white outline-none transition hover:bg-white/20 ${
                            activeFocus === 'next' ? 'scale-105 ring-2 ring-purple-500' : ''
                          }`}
                        >
                          Selanjutnya
                        </button>
                      ) : (
                        <div className="justify-self-end" />
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </main>
  )
}

function formatStatus(status: string) {
  if (!status) return 'Unknown'
  return status.charAt(0).toUpperCase() + status.slice(1)
}
