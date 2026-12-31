/**
 * Runs before `pnpm dev`: creates .dev.vars from the example the first time
 * and applies pending D1 migrations to the local database.
 */
import { copyFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { applyMigrations, d1DatabaseId } from './d1-migrate.ts'

const root = path.resolve(import.meta.dirname, '..')
const devVars = path.join(root, '.dev.vars')

if (!existsSync(devVars)) {
  copyFileSync(path.join(root, '.dev.vars.example'), devVars)
  console.log('created .dev.vars from .dev.vars.example')
}

// cf applies local migrations by database ID (local state lives in .cloudflare/state).
if (d1DatabaseId()) applyMigrations(['--local'])
else console.warn('skipping local D1 migrations: set the DB id in cloudflare.config.ts (see README → "Crear D1")')
