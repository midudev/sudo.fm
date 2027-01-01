/**
 * Applies pending D1 migrations with cf: `node scripts/d1-migrate.ts` (remote)
 * or `node scripts/d1-migrate.ts --local`. cf needs the database ID, which is
 * read from the DB binding in cloudflare.config.ts.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import config from '../cloudflare.config.ts'

const root = path.resolve(import.meta.dirname, '..')

export function d1DatabaseId(): string | undefined {
  const env = config.worker.env as Record<string, { type?: string; id?: string }> | undefined
  const db = env?.DB
  return db && db.type === 'd1' ? db.id : undefined
}

export function applyMigrations(args: string[] = []): void {
  const id = d1DatabaseId()
  if (!id) {
    throw new Error(
      'The DB binding in cloudflare.config.ts has no id yet. Create the database (`cf d1 create --name sudo-fm`) and set its id there.',
    )
  }
  // Always the project's own cf, regardless of PATH or OS. Without a TTY on
  // stdin, cf applies the migrations without asking for confirmation.
  const cf = path.join(root, 'node_modules', 'cf', 'bin', 'cf')
  execFileSync(process.execPath, [cf, 'd1', 'migrations', 'apply', id, '--dir', 'migrations', ...args], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) applyMigrations(process.argv.slice(2))
