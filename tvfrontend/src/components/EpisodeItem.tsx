import type { Episode } from '../types/api'
import { FocusableItem } from './FocusableItem'

interface EpisodeItemProps {
  episode: Episode
  focusId: string
  focusedId: string | null
  onFocus: (focusId: string) => void
  onSelect: (episode: Episode) => void
  completed?: boolean
  trackerEnabled?: boolean
  completionDisabled?: boolean
  onToggleCompleted?: (episode: Episode, completed: boolean) => void
}

export function EpisodeItem({
  episode,
  focusId,
  focusedId,
  onFocus,
  onSelect,
  completed = false,
  trackerEnabled = false,
  completionDisabled = false,
  onToggleCompleted,
}: EpisodeItemProps) {
  return (
    <div className="flex w-full gap-3">
      <FocusableItem
        focusId={focusId}
        focusedId={focusedId}
        onFocus={onFocus}
        onEnter={() => onSelect(episode)}
        className="flex min-w-0 flex-1 items-center justify-between gap-6 rounded-md border border-white/10 bg-white/5 px-6 py-5 text-left outline-none transition-transform duration-150"
        ariaLabel={`Watch episode ${episode.number}`}
      >
        <div className="min-w-0">
          <p className="text-xl font-bold text-white">Episode {episode.number}</p>
          <p className="mt-1 truncate text-lg text-gray-400">{episode.title}</p>
        </div>
        <span className="shrink-0 rounded bg-cyan px-4 py-2 text-lg font-black text-black">Tonton</span>
      </FocusableItem>

      {trackerEnabled ? (
        <FocusableItem
          focusId={`${focusId}-completed`}
          focusedId={focusedId}
          onFocus={onFocus}
          onEnter={() => onToggleCompleted?.(episode, !completed)}
          disabled={completionDisabled}
          className={`w-36 shrink-0 rounded-md border px-4 py-5 text-lg font-black outline-none transition-transform duration-150 ${
            completed
              ? 'border-emerald-300/60 bg-emerald-400 text-black'
              : 'border-white/10 bg-white/10 text-white'
          }`}
          ariaLabel={`${completed ? 'Mark unwatched' : 'Mark completed'} episode ${episode.number}`}
        >
          {completionDisabled ? '...' : completed ? 'Selesai' : 'Belum'}
        </FocusableItem>
      ) : null}
    </div>
  )
}
