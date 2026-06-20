import { registry } from '../src/core/registry'
import type { IProvider } from '../src/core/provider.interface'
import { registerDefaultProviders } from '../src/providers'

registerDefaultProviders(registry)

const [providerId, command, ...args] = Bun.argv.slice(2)

if (!providerId || !command) {
  printUsage()
  process.exit(1)
}

try {
  const provider = registry.get(providerId)
  const result = await runCommand(provider, command, args)
  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  console.error(
    JSON.stringify(
      {
        error: error instanceof Error ? error.name : 'Error',
        message: error instanceof Error ? error.message : String(error),
      },
      null,
      2,
    ),
  )
  process.exit(1)
}

async function runCommand(
  provider: IProvider,
  command: string,
  args: string[],
): Promise<unknown> {
  switch (command) {
    case 'catalog': {
      const page = args[0] ? Number.parseInt(args[0], 10) : 1
      const genre = args[1]
      return provider.getCatalog(Number.isFinite(page) && page > 0 ? page : 1, genre)
    }
    case 'search': {
      const query = args[0]
      if (!query) throw new Error('search requires a query')
      return provider.search(query, args[1])
    }
    case 'detail': {
      const slug = args[0]
      if (!slug) throw new Error('detail requires a slug')
      return provider.getDetail(slug)
    }
    case 'stream': {
      const episodeId = args[0]
      if (!episodeId) throw new Error('stream requires an episode id')
      return provider.resolveStream(episodeId)
    }
    case 'genres':
      return provider.getGenres()
    default:
      throw new Error(`Unknown command "${command}"`)
  }
}

function printUsage(): void {
  console.error(`Usage:
  bun run scripts/test-provider.ts anichin catalog [page] [genre]
  bun run scripts/test-provider.ts anichin search "soul land" [genre]
  bun run scripts/test-provider.ts anichin detail "anime-slug"
  bun run scripts/test-provider.ts anichin stream "episode-slug"
  bun run scripts/test-provider.ts anichin genres`)
}
