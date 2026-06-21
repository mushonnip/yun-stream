import { useEffect } from 'react'

export type RemoteAction =
  | 'LEFT'
  | 'UP'
  | 'RIGHT'
  | 'DOWN'
  | 'ENTER'
  | 'BACK'
  | 'PLAY'
  | 'PAUSE'
  | 'STOP'
  | 'FF'
  | 'RW'
  | 'RED'
  | 'GREEN'
  | 'YELLOW'
  | 'BLUE'

const KEY_MAP: Record<number, RemoteAction> = {
  8: 'BACK',
  37: 'LEFT',
  38: 'UP',
  39: 'RIGHT',
  40: 'DOWN',
  13: 'ENTER',
  461: 'BACK',
  27: 'BACK',
  415: 'PLAY',
  19: 'PAUSE',
  166: 'BACK',
  413: 'STOP',
  417: 'FF',
  412: 'RW',
  403: 'RED',
  404: 'GREEN',
  405: 'YELLOW',
  406: 'BLUE',
  10009: 'BACK',
}

export function useRemote(handlers: Partial<Record<RemoteAction, () => void>>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = KEY_MAP[event.keyCode]
      if (!action) return
      if (action === 'BACK' && event.key === 'Backspace' && isEditableTarget(event.target)) return

      const handler = handlers[action]
      if (!handler) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      handler()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [handlers])
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
}
