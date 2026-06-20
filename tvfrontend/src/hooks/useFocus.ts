import { useCallback, useEffect, useState } from 'react'

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'

function getFocusableElements(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-focusable="true"]')).filter(
    (element) => !element.hasAttribute('disabled') && element.offsetParent !== null,
  )
}

function elementByFocusId(focusId: string | null): HTMLElement | null {
  if (!focusId) return null
  return getFocusableElements().find((element) => element.dataset.focusId === focusId) ?? null
}

function getCenter(rect: DOMRect) {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

export function useFocus(initialFocusId?: string) {
  const [focusedId, setFocusedId] = useState<string | null>(initialFocusId ?? null)

  useEffect(() => {
    if (focusedId && elementByFocusId(focusedId)) return

    const first = getFocusableElements()[0]
    if (first?.dataset.focusId) setFocusedId(first.dataset.focusId)
  }, [focusedId])

  useEffect(() => {
    const elements = getFocusableElements()

    elements.forEach((element) => {
      const active = element.dataset.focusId === focusedId
      element.classList.toggle('focused', active)
      element.setAttribute('tabindex', active ? '0' : '-1')
      if (active) {
        element.focus({ preventScroll: true })
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    })
  }, [focusedId])

  const moveFocus = useCallback(
    (direction: Direction) => {
      const elements = getFocusableElements()
      if (!elements.length) return

      const current = elementByFocusId(focusedId)
      if (!current) {
        const first = elements[0]
        if (first?.dataset.focusId) setFocusedId(first.dataset.focusId)
        return
      }

      const currentRect = current.getBoundingClientRect()
      const currentCenter = getCenter(currentRect)

      let bestElement: HTMLElement | null = null
      let bestScore = Number.POSITIVE_INFINITY

      for (const element of elements) {
        if (element === current) continue

        const rect = element.getBoundingClientRect()
        const center = getCenter(rect)
        const dx = center.x - currentCenter.x
        const dy = center.y - currentCenter.y

        const inDirection =
          (direction === 'UP' && dy < -8) ||
          (direction === 'DOWN' && dy > 8) ||
          (direction === 'LEFT' && dx < -8) ||
          (direction === 'RIGHT' && dx > 8)

        if (!inDirection) continue

        const mainDistance = direction === 'UP' || direction === 'DOWN' ? Math.abs(dy) : Math.abs(dx)
        const crossDistance = direction === 'UP' || direction === 'DOWN' ? Math.abs(dx) : Math.abs(dy)
        const overlaps =
          direction === 'UP' || direction === 'DOWN'
            ? rangesOverlap(currentRect.left, currentRect.right, rect.left, rect.right)
            : rangesOverlap(currentRect.top, currentRect.bottom, rect.top, rect.bottom)
        const overlapBonus = overlaps ? -500 : 0
        const score = mainDistance * 2 + crossDistance + overlapBonus

        if (score < bestScore) {
          bestElement = element
          bestScore = score
        }
      }

      if (bestElement?.dataset.focusId) {
        setFocusedId(bestElement.dataset.focusId)
      }
    },
    [focusedId],
  )

  const activateFocused = useCallback(() => {
    const current = elementByFocusId(focusedId)
    current?.click()
  }, [focusedId])

  return {
    focusedId,
    setFocusedId,
    moveFocus,
    activateFocused,
  }
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd)
}
