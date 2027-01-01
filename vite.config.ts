import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'
import { catalogPlugin } from './vite/catalog-plugin.ts'
import { sitePlugin } from './vite/site-plugin.ts'

export default defineConfig({
  plugins: [catalogPlugin(), cloudflare(), sitePlugin()],
  build: {
    target: 'es2022',
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            // The catalog changes on its own, so it keeps its cache independent of the app code.
            codeSplitting: {
              groups: [{ name: 'catalog', test: /virtual:catalog/ }],
            },
          },
        },
      },
    },
  },
})
