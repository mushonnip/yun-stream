export class ProviderNotFoundError extends Error {
  constructor(public readonly id: string) {
    super(`Provider "${id}" not found`)
    this.name = 'ProviderNotFoundError'
  }
}

export class ScrapeError extends Error {
  constructor(public readonly url: string, public readonly reason: string) {
    super(`Scrape failed for ${url}: ${reason}`)
    this.name = 'ScrapeError'
  }
}

export class StreamNotFoundError extends Error {
  constructor(public readonly episodeId: string) {
    super(`Stream URL could not be resolved for episode: ${episodeId}`)
    this.name = 'StreamNotFoundError'
  }
}
