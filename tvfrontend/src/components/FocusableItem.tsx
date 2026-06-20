import type { ReactNode } from 'react'

interface FocusableItemProps {
  focusId: string
  focusedId: string | null
  onFocus: (focusId: string) => void
  onEnter: () => void
  className?: string
  disabled?: boolean
  children: ReactNode
  ariaLabel?: string
}

export function FocusableItem({
  focusId,
  focusedId,
  onFocus,
  onEnter,
  className = '',
  disabled = false,
  children,
  ariaLabel,
}: FocusableItemProps) {
  const active = focusedId === focusId

  return (
    <button
      type="button"
      data-focusable="true"
      data-focus-id={focusId}
      disabled={disabled}
      aria-label={ariaLabel}
      onFocus={() => onFocus(focusId)}
      onMouseEnter={() => onFocus(focusId)}
      onClick={onEnter}
      className={`${className} ${active ? 'focused' : ''}`}
    >
      {children}
    </button>
  )
}
