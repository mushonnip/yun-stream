import type { Episode } from '../types/api'
import { FocusableItem } from './FocusableItem'

interface EpisodeItemProps {
  episode: Episode
  focusId: string
  focusedId: string | null
  onFocus: (focusId: string) => void
  onSelect: (episode: Episode) => void
}

export function EpisodeItem({ episode, focusId, focusedId, onFocus, onSelect }: EpisodeItemProps) {
  return (
    <FocusableItem
      focusId={focusId}
      focusedId={focusedId}
      onFocus={onFocus}
      onEnter={() => onSelect(episode)}
      className="flex w-full items-center justify-between gap-6 rounded-md border border-white/10 bg-white/5 px-6 py-5 text-left outline-none transition-transform duration-150"
      ariaLabel={`Watch episode ${episode.number}`}
    >
      <div className="min-w-0">
        <p className="text-xl font-bold text-white">Episode {episode.number}</p>
        <p className="mt-1 truncate text-lg text-gray-400">{episode.title}</p>
      </div>
      <span className="shrink-0 rounded bg-cyan px-4 py-2 text-lg font-black text-black">Tonton</span>
    </FocusableItem>
  )
}
