import { useMemo, useState } from 'react'
import { ErrorMessage } from '../components/ErrorMessage'
import { FocusableItem } from '../components/FocusableItem'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { PosterCard } from '../components/PosterCard'
import { useApi } from '../hooks/useApi'
import { useFocus } from '../hooks/useFocus'
import { useRemote } from '../hooks/useRemote'
import { api } from '../lib/api'
import type { AnimeItem } from '../types/api'

const KEYBOARD_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

interface SearchScreenProps {
  onBack: () => void
  onSelect: (anime: AnimeItem) => void
}

export function SearchScreen({ onBack, onSelect }: SearchScreenProps) {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const { focusedId, setFocusedId, moveFocus, activateFocused } = useFocus('search-input')
  const results = useApi(
    () => (submittedQuery.trim().length >= 2 ? api.search(submittedQuery.trim()) : Promise.resolve({ query: '', items: [] })),
    [submittedQuery],
  )

  useRemote({
    UP: () => moveFocus('UP'),
    DOWN: () => moveFocus('DOWN'),
    LEFT: () => moveFocus('LEFT'),
    RIGHT: () => moveFocus('RIGHT'),
    ENTER: activateFocused,
    BACK: onBack,
  })

  const keyboard = useMemo(() => KEYBOARD_ROWS.map((row) => row.split('')), [])

  const submit = () => {
    if (query.trim().length >= 2) setSubmittedQuery(query)
  }

  return (
    <main className="min-h-screen bg-ink text-white">
      <div className="scanline-bg min-h-screen px-12 py-10">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-xl font-black uppercase tracking-[0.35em] text-cyan">Search</p>
            <h1 className="mt-2 text-5xl font-black">Cari Donghua</h1>
          </div>
          <FocusableItem
            focusId="search-back"
            focusedId={focusedId}
            onFocus={setFocusedId}
            onEnter={onBack}
            className="rounded-md bg-white/10 px-6 py-3 text-xl font-bold outline-none transition-transform"
          >
            Back
          </FocusableItem>
        </header>

        <div className="grid grid-cols-[minmax(520px,0.9fr)_1fr] gap-10">
          <section>
            <input
              data-focusable="true"
              data-focus-id="search-input"
              value={query}
              onFocus={() => setFocusedId('search-input')}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit()
              }}
              placeholder="Ketik judul..."
              className="mb-6 w-full rounded-md border-2 border-white/10 bg-white px-6 py-5 text-3xl font-black text-black outline-none"
            />

            <div className="space-y-4 rounded-md border border-white/10 bg-white/5 p-6">
              {keyboard.map((row) => (
                <div key={row.join('')} className="flex justify-center gap-3">
                  {row.map((letter) => (
                    <FocusableItem
                      key={letter}
                      focusId={`key-${letter}`}
                      focusedId={focusedId}
                      onFocus={setFocusedId}
                      onEnter={() => setQuery((value) => value + letter.toLowerCase())}
                      className="h-16 w-16 rounded bg-white/10 text-2xl font-black outline-none transition-transform"
                    >
                      {letter}
                    </FocusableItem>
                  ))}
                </div>
              ))}

              <div className="flex gap-4 pt-2">
                <FocusableItem
                  focusId="key-space"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={() => setQuery((value) => `${value} `)}
                  className="flex-1 rounded bg-white/10 py-4 text-xl font-black outline-none transition-transform"
                >
                  Space
                </FocusableItem>
                <FocusableItem
                  focusId="key-delete"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={() => setQuery((value) => value.slice(0, -1))}
                  className="flex-1 rounded bg-white/10 py-4 text-xl font-black outline-none transition-transform"
                >
                  Delete
                </FocusableItem>
                <FocusableItem
                  focusId="key-clear"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={() => {
                    setQuery('')
                    setSubmittedQuery('')
                  }}
                  className="flex-1 rounded bg-white/10 py-4 text-xl font-black outline-none transition-transform"
                >
                  Clear
                </FocusableItem>
                <FocusableItem
                  focusId="key-submit"
                  focusedId={focusedId}
                  onFocus={setFocusedId}
                  onEnter={submit}
                  className="flex-1 rounded bg-cyan py-4 text-xl font-black text-black outline-none transition-transform"
                >
                  Search
                </FocusableItem>
              </div>
            </div>
          </section>

          <section className="min-h-[680px]">
            {results.loading && submittedQuery ? <LoadingSpinner label="Mencari" /> : null}
            {results.error ? (
              <ErrorMessage
                message={results.error}
                focusId="search-retry"
                focusedId={focusedId}
                onFocus={setFocusedId}
                onRetry={() => void results.retry()}
              />
            ) : null}

            {!submittedQuery ? (
              <div className="flex h-full items-center justify-center rounded-md border border-white/10 bg-white/5 p-10 text-center text-3xl font-bold text-gray-300">
                Masukkan minimal 2 huruf.
              </div>
            ) : null}

            {submittedQuery && !results.loading && !results.error ? (
              <>
                <p className="mb-5 text-2xl font-bold text-gray-300">
                  {results.data?.items.length ?? 0} hasil untuk "{submittedQuery}"
                </p>
                <div className="grid grid-cols-3 gap-6">
                  {(results.data?.items ?? []).map((anime) => (
                    <PosterCard
                      key={anime.slug}
                      anime={anime}
                      focusId={`search-poster-${anime.slug}`}
                      focusedId={focusedId}
                      onFocus={setFocusedId}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  )
}
