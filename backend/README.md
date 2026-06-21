# Yun Stream Backend

Modular Bun/Elysia backend for streaming provider scraping. The API acts as a proxy between a TV client and provider-specific anime or donghua sites.

## Architecture

Providers implement the shared `IProvider` contract in `src/core/provider.interface.ts`. Core route handlers only talk to that interface, so each streaming site can keep its selectors, URL patterns, and stream resolution logic isolated in `src/providers/{provider}`.

The default provider is Anichin (`anichin.moe`). It implements:

- catalog listing
- anime detail and episode parsing
- search
- stream URL resolution
- genre listing

Provider responses are cached in an in-memory TTL cache using keys shaped as `${providerId}:${method}:${JSON.stringify(args)}`.

## Run

```bash
bun install
bun run dev
```

The server listens on `PORT` or `3000`.

## API

```text
GET /providers
GET /health
GET /:provider/anime?page=1&genre=action
GET /:provider/anime/:slug
GET /:provider/search?q=soul+land&genre=action
GET /:provider/stream/:episodeId
GET /:provider/genres
GET /:provider/tracker/:slug
PATCH /:provider/tracker/:slug
```

The default provider id is `anichin`.

Tracker routes are only enabled for `anichin`. They proxy the AniChin Tracker
Worker so the TV frontend does not need to include the tracker token.

## Curl Tests

Start the server with `bun run dev`, then test the API:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/providers
curl "http://localhost:3000/anichin/anime?page=1"
curl "http://localhost:3000/anichin/search?q=soul%20land"
curl http://localhost:3000/anichin/genres
```

For detail and stream routes, use slugs returned by catalog/search:

```bash
curl http://localhost:3000/anichin/anime/example-anime-slug
curl http://localhost:3000/anichin/stream/example-episode-slug
```

## Frontend Stream Flow

The flow is the same shape as Cloudstream providers:

1. Search or browse catalog to get an anime `slug`.
2. Load anime detail with that `slug`.
3. Pick an `episode.id` from the returned episode list.
4. Call the stream endpoint with that episode id.
5. Play `streamUrl`, or let the user choose from `sources`.

Example:

```bash
curl -s "http://localhost:3000/anichin/search?q=soul%20land" | jq '.items[] | {title, slug}'

curl -s "http://localhost:3000/anichin/anime/soul-land-2-the-unrivaled-tang-sect" \
  | jq '.episodes[-1] | {number, title, id}'

curl -s "http://localhost:3000/anichin/stream/soul-land-2-the-unrivaled-tang-sect-episode-157-subtitle-indonesia" \
  | jq '{type, streamUrl, sources: [.sources[] | {name, type, quality, streamUrl}]}'
```

`streamUrl` is the preferred playable URL for the frontend video player. For HLS responses, use an HLS-capable player such as hls.js on browsers that do not play `.m3u8` natively. `sources` contains the Cloudstream-like mirror list; entries with `type: "hls"` or `type: "mp4"` are directly playable, while `type: "embed"` is a web player URL.

## Test A Provider

```bash
bun run test-provider anichin catalog
bun run test-provider anichin search "soul land"
bun run test-provider anichin detail "anime-slug"
bun run test-provider anichin stream "episode-slug"
bun run test-provider anichin genres
```

Results are printed as formatted JSON.

## Environment

```env
PORT=3000
ANICHIN_BASE_URL=https://anichin.moe
# ANICHIN_ENABLED=true
TRACKER_API_BASE_URL=https://donghua.mushonnip.id
TRACKER_API_AUTH=your-tracker-token
```

## Add A New Provider

1. Create `src/providers/{name}/`.
2. Copy `src/providers/anichin/` as a template.
3. Update the provider config, selectors, URL builders, and stream resolver.
4. Ensure the provider implements every method in `IProvider`.
5. Register it in `src/providers/index.ts` with `registry.register(new NewProvider())`.
6. Access it through `GET /new-provider-id/anime` and the other provider-prefixed routes.
