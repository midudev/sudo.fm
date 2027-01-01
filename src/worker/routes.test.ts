import { expect, it } from 'bun:test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { PRESENCE_PATH } from '../shared/presence.ts'

const root = path.join(import.meta.dirname, '../..')

/** Cloudflare answers with the 404 page to everything that is neither a file nor in this list. */
it('sends the home and the counter to the Worker, in both configurations', async () => {
  const lists = [
    /runWorkerFirst: (\[.*?\])/.exec(await readFile(path.join(root, 'cloudflare.config.ts'), 'utf8'))![1]!.replaceAll("'", '"'),
    /"run_worker_first": (\[.*?\])/.exec(await readFile(path.join(root, 'wrangler.jsonc'), 'utf8'))![1]!,
  ].map((list) => JSON.parse(list) as string[])
  for (const routes of lists) {
    const reaches = (pathname: string) => routes.some((route) => path.matchesGlob(pathname, route))
    expect(reaches('/')).toBe(true)
    expect(reaches(PRESENCE_PATH)).toBe(true)
    expect(reaches('/songs')).toBe(false)
  }
  expect(lists[0]).toEqual(lists[1]!)
})
