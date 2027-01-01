import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { catalogPlugin } from './vite/catalog-plugin.ts'
import { sitePlugin } from './vite/site-plugin.ts'

export default defineConfig({
  plugins: [catalogPlugin(), react(), cloudflare(), sitePlugin()],
  build: {
    target: 'es2022',
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            // React hardly ever changes and the catalog changes on its own: each one keeps its cache.
            codeSplitting: {
              groups: [
                { name: 'react', test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
                { name: 'catalog', test: /virtual:catalog/ },
              ],
            },
          },
        },
      },
    },
  },
})
