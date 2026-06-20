import type { ProviderRegistry } from '../core/registry'
import { AnichinProvider } from './anichin'

export function registerDefaultProviders(registry: ProviderRegistry): void {
  registry.register(new AnichinProvider())
}
