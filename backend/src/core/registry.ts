import type { IProvider, ProviderConfig } from './provider.interface'
import { ProviderNotFoundError } from './errors'

export class ProviderRegistry {
  private providers = new Map<string, IProvider>()

  register(provider: IProvider): void {
    this.providers.set(provider.config.id, provider)
    console.log(`[registry] registered provider: ${provider.config.id}`)
  }

  get(id: string): IProvider {
    const provider = this.providers.get(id)
    if (!provider) throw new ProviderNotFoundError(id)
    if (!provider.config.enabled) throw new Error(`Provider "${id}" is disabled`)
    return provider
  }

  list(): ProviderConfig[] {
    return [...this.providers.values()].map((provider) => provider.config)
  }
}

export const registry = new ProviderRegistry()
