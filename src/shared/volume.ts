/** The higher, the quieter the low end of the slider. */
const CURVE = 2.5

/**
 * From the position of the volume slider (0–1) to the gain of the audio (0–1).
 *
 * The ear is logarithmic: with a linear gain the lowest step (5 %) is still
 * loud (-26 dB) and the next one is silence. With this curve that step is
 * -65 dB, so there is room for quiet background music before the mute.
 */
export const volumeToGain = (volume: number): number => Math.min(1, Math.max(0, volume)) ** CURVE
