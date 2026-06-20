export function LoadingSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-6 text-white">
      <div className="h-16 w-16 animate-spin rounded-full border-4 border-white/20 border-t-purple-500" />
      <p className="text-2xl font-bold">{label}</p>
    </div>
  )
}
