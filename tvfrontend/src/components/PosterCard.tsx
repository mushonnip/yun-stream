import type { AnimeItem } from '../types/api'
import { FocusableItem } from './FocusableItem'

interface PosterCardProps {
  anime: AnimeItem
  focusId: string
  focusedId: string | null
  onFocus: (focusId: string) => void
  onSelect: (anime: AnimeItem) => void
}

export function PosterCard({ anime, focusId, focusedId, onFocus, onSelect }: PosterCardProps) {
  return (
    <FocusableItem
      focusId={focusId}
      focusedId={focusedId}
      onFocus={onFocus}
      onEnter={() => onSelect(anime)}
      ariaLabel={`Open ${anime.title}`}
      className="group relative w-full overflow-hidden rounded-md bg-panel text-left shadow-xl outline-none transition-transform duration-150"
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
    </FocusableItem>
  )
}

function formatStatus(status: string) {
  if (!status) return 'Unknown'
  return status.charAt(0).toUpperCase() + status.slice(1)
}
