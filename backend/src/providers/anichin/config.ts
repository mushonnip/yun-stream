import type { ProviderConfig } from '../../core/provider.interface'

function env(name: string): string | undefined {
  return process.env[name]
}

function envFlag(name: string, fallback: boolean): boolean {
  const value = env(name)
  if (value === undefined) return fallback
  return !['0', 'false', 'no', 'off'].includes(value.toLowerCase())
}

export const anichinConfig: ProviderConfig = {
  id: 'anichin',
  name: 'Anichin',
  baseUrl: env('ANICHIN_BASE_URL') ?? 'https://anichin.moe',
  language: 'id',
  enabled: envFlag('ANICHIN_ENABLED', true),
  ttl: {
    catalog: 60 * 60 * 1000,
    detail: 30 * 60 * 1000,
    stream: 10 * 60 * 1000,
    search: 15 * 60 * 1000,
  },
}
