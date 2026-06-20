import { FocusableItem } from './FocusableItem'

interface ErrorMessageProps {
  title?: string
  message: string
  focusId: string
  focusedId: string | null
  onFocus: (focusId: string) => void
  onRetry: () => void
}

export function ErrorMessage({
  title = 'Tidak bisa memuat data',
  message,
  focusId,
  focusedId,
  onFocus,
  onRetry,
}: ErrorMessageProps) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start gap-6 rounded-md border border-red-400/50 bg-red-950/40 p-8 text-white">
      <div>
        <h2 className="text-3xl font-black">{title}</h2>
        <p className="mt-3 text-xl text-red-100">{message}</p>
      </div>
      <FocusableItem
        focusId={focusId}
        focusedId={focusedId}
        onFocus={onFocus}
        onEnter={onRetry}
        className="rounded bg-white px-6 py-3 text-xl font-black text-black outline-none transition-transform"
      >
        Coba lagi
      </FocusableItem>
    </div>
  )
}
