/** Terminal helpers shared by the catalog CLIs. */
import { createInterface } from 'node:readline/promises'

const useColor = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (open: number, close: number) => (s: string) => (useColor ? `\x1b[${open}m${s}\x1b[${close}m` : s)
export const c = {
  dim: paint(2, 22),
  bold: paint(1, 22),
  amber: paint(33, 39),
  green: paint(32, 39),
  red: paint(31, 39),
}

export class CliError extends Error {}

export const interactive = process.stdin.isTTY && process.stdout.isTTY

export const ask = async (question: string, fallback = ''): Promise<string> => {
  if (!interactive) return fallback
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = (await rl.question(`${question}${fallback ? c.dim(` (${fallback})`) : ''}: `)).trim()
    return answer || fallback
  } finally {
    rl.close()
  }
}

export const confirm = async (question: string): Promise<boolean> => {
  if (!interactive) return false
  return /^y(es)?$/i.test(await ask(`${question} [y/N]`))
}

export const runCli = (main: () => Promise<void>) => {
  main().catch((error: unknown) => {
    console.error(c.red(`\n✗ ${error instanceof Error ? error.message : String(error)}\n`))
    process.exitCode = 1
  })
}
