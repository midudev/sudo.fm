/** localStorage / sessionStorage that never throws (private mode, blocked storage…). */
const wrap = (getArea: () => Storage) => ({
  get<T>(key: string): T | null {
    try {
      const raw = getArea().getItem(`shipfm.${key}`)
      return raw === null ? null : (JSON.parse(raw) as T)
    } catch {
      return null
    }
  },
  set(key: string, value: unknown): void {
    try {
      getArea().setItem(`shipfm.${key}`, JSON.stringify(value))
    } catch {
      // Storage unavailable: the radio works, it just won't remember.
    }
  },
})

export const local = wrap(() => window.localStorage)
export const session = wrap(() => window.sessionStorage)
