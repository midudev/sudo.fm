/**
 * Minimal D1 implementation on top of node:sqlite (D1 is SQLite), so Worker
 * handlers can be tested against the real migrations without workerd.
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

class Statement {
  readonly db: DatabaseSync
  readonly sql: string
  readonly params: SQLInputValue[]

  constructor(db: DatabaseSync, sql: string, params: SQLInputValue[] = []) {
    this.db = db
    this.sql = sql
    this.params = params
  }

  bind(...params: unknown[]) {
    return new Statement(this.db, this.sql, params as SQLInputValue[])
  }

  execute() {
    const statement = this.db.prepare(this.sql)
    if (statement.columns().length > 0) {
      return { results: statement.all(...this.params), success: true, meta: { changes: 0 } }
    }
    const info = statement.run(...this.params)
    return { results: [], success: true, meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } }
  }

  async run() {
    return this.execute()
  }

  async all() {
    return this.execute()
  }

  async first(column?: string) {
    const row = this.db.prepare(this.sql).get(...this.params) as Record<string, unknown> | undefined
    if (!row) return null
    return column ? (row[column] ?? null) : row
  }
}

const MIGRATIONS_SQL = (() => {
  const dir = path.join(import.meta.dirname, '..', 'migrations')
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((file) => readFileSync(path.join(dir, file), 'utf8'))
    .join('\n')
})()

export const createTestDb = () => {
  const db = new DatabaseSync(':memory:')
  db.exec(MIGRATIONS_SQL)

  const d1 = {
    prepare: (sql: string) => new Statement(db, sql),
    async batch(statements: Statement[]) {
      db.exec('BEGIN')
      try {
        const results = statements.map((s) => s.execute())
        db.exec('COMMIT')
        return results
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
    async exec(sql: string) {
      db.exec(sql)
      return { count: 0, duration: 0 }
    },
  }

  return { d1: d1 as unknown as D1Database, sqlite: db }
}
