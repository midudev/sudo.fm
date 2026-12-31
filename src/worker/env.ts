/**
 * Bindings and settings used by the Worker. Kept explicit (rather than the
 * generated `Env`) because secrets and Access settings are optional.
 */
export interface AppEnv {
  DB: D1Database
  ANALYTICS?: AnalyticsEngineDataset
  ASSETS?: Fetcher
  /** HMAC key for anonymous listener ids. Required for likes. */
  LISTENER_SECRET?: string
  /** Cloudflare Access team domain, e.g. "my-team.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string
  /** Audience tag of the Access application protecting /admin. */
  ACCESS_AUD?: string
  /** Optional bearer token for /api/admin when Access is not set up yet. */
  ADMIN_TOKEN?: string
  /** "1" to open /admin on localhost without auth (local dev only). */
  ADMIN_DEV_BYPASS?: string
}
