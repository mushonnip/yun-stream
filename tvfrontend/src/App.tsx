import { useCallback, useEffect, useRef, useState } from 'react'
import { CatalogScreen } from './screens/CatalogScreen'
import { DetailScreen } from './screens/DetailScreen'
import { PlayerScreen } from './screens/PlayerScreen'
import { SearchScreen } from './screens/SearchScreen'
import type { AnimeDetail, AnimeItem, Episode } from './types/api'

type Screen =
  | { name: 'catalog' }
  | { name: 'search' }
  | { name: 'detail'; anime: AnimeItem }
  | { name: 'player'; detail: AnimeDetail; episode: Episode }

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'catalog' })
  const [catalogFocusId, setCatalogFocusId] = useState<string | null>(null)
  const screenRef = useRef(screen)
  const screenStackRef = useRef<Screen[]>([])

  const setCurrentScreen = useCallback((next: Screen) => {
    screenRef.current = next
    setScreen(next)
  }, [])

  const setCurrentStack = useCallback((next: Screen[]) => {
    screenStackRef.current = next
  }, [])

  useEffect(() => {
    window.history.replaceState({ yunStreamScreen: screenRef.current.name }, '')
  }, [])

  useEffect(() => {
    const onPopState = () => {
      const previous = screenStackRef.current[screenStackRef.current.length - 1]
      if (!previous) return

      setCurrentStack(screenStackRef.current.slice(0, -1))
      setCurrentScreen(previous)
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [setCurrentScreen, setCurrentStack])

  const navigate = useCallback((next: Screen) => {
    const nextStack = [...screenStackRef.current, screenRef.current]
    setCurrentStack(nextStack)
    setCurrentScreen(next)
    window.history.pushState({ yunStreamScreen: next.name }, '')
  }, [setCurrentScreen, setCurrentStack])

  const goBack = useCallback(() => {
    if (screenStackRef.current.length === 0) return
    window.history.back()
  }, [])

  if (screen.name === 'search') {
    return (
      <SearchScreen
        onBack={goBack}
        onSelect={(anime) => navigate({ name: 'detail', anime })}
      />
    )
  }

  if (screen.name === 'detail') {
    return (
      <DetailScreen
        anime={screen.anime}
        onBack={goBack}
        onPlay={(detail, episode) => navigate({ name: 'player', detail, episode })}
      />
    )
  }

  if (screen.name === 'player') {
    return <PlayerScreen detail={screen.detail} episode={screen.episode} onBack={goBack} />
  }

  return (
    <CatalogScreen
      rememberedFocusId={catalogFocusId}
      onFocusChange={setCatalogFocusId}
      onSearch={() => navigate({ name: 'search' })}
      onSelect={(anime) => {
        setCatalogFocusId(`poster-${anime.slug}`)
        navigate({ name: 'detail', anime })
      }}
    />
  )
}
