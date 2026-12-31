import type { AnalyticsEventType } from '../shared/events.ts'

/**
 * Analytics Engine data point layout (dataset `ship_fm_events`):
 *
 *   index1   track_id     sampling key
 *   blob1    event        impression | start | valid_play | complete | skip_10 | skip_30 | replay | listen | like | unlike
 *   blob2    track_id
 *   blob3    session_id   random per browser-tab session (likes: empty if unknown)
 *   blob4    play_id      random per play (likes: empty)
 *   blob5    detail       start: "first" | "repeat"
 *   double1  seconds      listen: seconds since previous heartbeat;
 *                         valid_play/complete/skip_*: seconds listened in that play
 *   double2  duration     track duration from the catalog
 *   double3  ratio        double1 / double2 for valid_play/complete/skip_*
 *
 * No IP, user agent, country or listener id is ever written.
 */
export interface AnalyticsPoint {
  event: AnalyticsEventType
  trackId: string
  sessionId?: string
  playId?: string
  detail?: string
  seconds?: number
  duration: number
}

export const writeAnalytics = (dataset: AnalyticsEngineDataset | undefined, point: AnalyticsPoint): void => {
  if (!dataset) return
  const seconds = point.seconds ?? 0
  const ratio = point.event !== 'listen' && point.duration > 0 ? Math.min(1, seconds / point.duration) : 0
  try {
    dataset.writeDataPoint({
      indexes: [point.trackId],
      blobs: [point.event, point.trackId, point.sessionId ?? '', point.playId ?? '', point.detail ?? ''],
      doubles: [seconds, point.duration, ratio],
    })
  } catch (err) {
    // Analytics must never break the API.
    console.warn('analytics engine write failed', err)
  }
}
