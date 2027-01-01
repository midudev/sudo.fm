import { createStore } from '../lib/store.ts'
import type { Radio } from '../player/radio.ts'
import { Start } from '../radio/Start.tsx'
import { StartAbout } from '../radio/StartAbout.tsx'

/** Enough of a radio to draw the start screen: it looks ready, and play() waits for the real one. */
const placeholder = {
  state: createStore({ track: {}, notice: null }),
  play: () => {},
} as unknown as Radio

/**
 * The first screen as HTML, so it shows up before any JavaScript arrives.
 * It has to match the first render of RadioApp: if it does not, React throws
 * it away and starts again, which shows up in the console and in the LCP.
 */
export const HomeShell = ({ trackCount }: { trackCount: number }) => (
  <div className="viewport" data-crt data-waiting>
    <Start radio={placeholder} />
    <div className="hud">
      <div className="stage">
        <a className="brand" href="/">
          sudo.fm
        </a>
      </div>
      <StartAbout trackCount={trackCount} />
    </div>
  </div>
)
