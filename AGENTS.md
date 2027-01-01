## Project

sudo.fm: instrumental focus radio. Vanilla TypeScript + Vite SPA and a Cloudflare Worker (`@cloudflare/vite-plugin`), D1, Workers Analytics Engine, Bun test. See README.md for architecture and SUNO_WORKFLOW.md for adding tracks.

## Development

Start the dev server in the background (it applies local D1 migrations first):

```
bun run dev
```

- Radio: http://localhost:5173.
- Before finishing a change run `bun run check` (typecheck + lint + test + build).
- Every push to `main` deploys (Workers Builds runs `bun run check:ci` and `bun run deploy`). `bun run deploy` also works by hand.
- Songs are not in Git. Run `bun run upload-audio` before pushing a catalog change, or the deploy fails.

## Conventions

- Pure logic lives in `src/shared/` (ranking, events, tags, report) and is unit tested. The Worker (`src/worker/`) and client only wire it up.
- Ranking knobs live in `DEFAULT_RANKING_CONFIG` (`src/shared/ranking.ts`). Event semantics live in `src/shared/events.ts`.
- The `<audio>` elements live outside the UI views (`src/client/player/radio.ts`, crossfades in `src/client/player/decks.ts`). Never create audio inside UI views.
- Player state and analytics state stay separate: analytics only listens to radio events.
- Only `rightsStatus === "approved" && active === true` tracks may reach clients or the build output.
- Catalog edits go through `scripts/tracks.ts` (`bun run add-track`, `bun run approve-track`, `bun run tracks`) or the Suno batch mode in `scripts/suno.ts` (`bun run suno:batch`, `bun run suno:import`). Suno presets live in `src/shared/suno.ts` and must match SUNO_WORKFLOW.md.
- Never automate suno.com (scraping, cookies, unofficial APIs): it breaks Suno's terms. Generation stays manual until there is official API access.
- Scripts run with plain Node type stripping: use erasable TypeScript only and `.ts` import extensions.
- Named exports, strict TypeScript, no component libraries.
- The site is in English and Spanish (`src/shared/i18n.ts`): every visible text needs both. Radio texts live in `src/shared/messages.ts`; names of scenes, channels and sounds live next to their definitions.
- Page text and metadata live in `src/shared/pages.en.ts` and `src/shared/pages.es.ts` and never reach the client bundle; addresses live in `src/shared/site.ts`.
- `README.md` (English) and `README.es.md` (Spanish) say the same: change both.
- `src/client/pages/HomeShell.ts` must match the DOM structure that `RadioApp` adopts (the build prerenders it and `mountRadioApp` attaches to it).
- The scene lives outside the UI views too (`src/client/radio/stage.ts`): views only tell it what to show. `src/client/boot.ts` is inlined in the HTML, so keep it tiny and never import the scene definitions there.
- Scene helpers in `scenes/pixels.ts` must keep their output identical when optimized.

## Documentation

- Cloudflare Workers + Vite: https://developers.cloudflare.com/workers/vite-plugin/
- D1: https://developers.cloudflare.com/d1/
- Analytics Engine: https://developers.cloudflare.com/analytics/analytics-engine/
