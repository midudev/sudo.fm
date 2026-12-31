import catalogJson from '../../catalog/tracks.json'
import { parseCatalog } from '../shared/catalog.ts'
import { createApp } from './app.ts'
import type { AppEnv } from './env.ts'

const app = createApp(parseCatalog(catalogJson))

export default {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
} satisfies ExportedHandler<AppEnv>
