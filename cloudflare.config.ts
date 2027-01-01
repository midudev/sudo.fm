import { bindings, defineConfig, exports } from 'cf/config'

export default defineConfig({
  accountId: '599228840df452ef6b4df93a2b67c0ee',
  worker: {
    name: 'sudo-fm',
    domains: ['sudo.fm'],
    compatibilityDate: '2026-10-01',
    entrypoint: './src/worker/index.ts',
    observability: {
      enabled: true,
    },
    assets: {
      notFoundHandling: '404-page',
    },
    exports: {
      PresenceRoom: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      ASSETS: bindings.assets(),
      PRESENCE: bindings.durableObject({ worker: 'sudo-fm', exportName: 'PresenceRoom' }),
    },
  },
})
