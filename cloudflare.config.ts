import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars, .dev.vars.example, dist/ship_fm/.dev.vars. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "ship-fm",
		compatibilityDate: "2026-10-01",
		entrypoint: "./src/worker/index.ts",
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: [
				"/api/*",
			],
		},
		env: {
			ACCESS_TEAM_DOMAIN: bindings.text(""),
			ACCESS_AUD: bindings.text(""),
			ANALYTICS: bindings.analyticsEngineDataset({
				name: "ship_fm_events",
			}),
			// Create it with `cf d1 create --name ship-fm` and add `id` here:
			// scripts/d1-migrate.ts (dev, deploy, db:migrate:*) reads it.
			DB: bindings.d1({
				name: "ship-fm",
			}),
			ASSETS: bindings.assets(),
		},
	},
});
