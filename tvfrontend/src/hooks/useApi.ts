import { useCallback, useEffect, useState } from 'react'
import type { DependencyList } from 'react'

export function useApi<T>(loader: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const result = await loader()
      setData(result)
      return result
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed'
      setError(message)
      return null
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    void run()
  }, [run])

  return { data, loading, error, retry: run }
}
