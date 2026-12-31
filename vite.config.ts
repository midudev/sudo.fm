import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { catalogPlugin } from './vite/catalog-plugin.ts'

export default defineConfig({
  plugins: [catalogPlugin(), react(), cloudflare()],
  build: {
    target: 'es2022',
  },
})
