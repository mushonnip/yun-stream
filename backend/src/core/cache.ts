export class TTLCache<T = unknown> {
  private store = new Map<string, { data: T; expiresAt: number }>()

  get(key: string): T | null {
    const entry = this.store.get(key)
    if (!entry) return null

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }

    return entry.data
  }

  set(key: string, data: T, ttlMs: number): void {
    this.store.set(key, { data, expiresAt: Date.now() + ttlMs })
  }

  invalidate(key: string): void {
    this.store.delete(key)
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key)
    }
  }

  size(): number {
    return this.store.size
  }
}

export function makeCacheKey(providerId: string, method: string, args: unknown): string {
  return `${providerId}:${method}:${JSON.stringify(args)}`
}

export const cache = new TTLCache()
