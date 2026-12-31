import { useState } from 'react'
import type { DailyPoint } from '../../shared/report.ts'

const WIDTH = 420
const HEIGHT = 120
const GAP = 2

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Plays per day, last 14 days. One series, one axis, hover for values. */
export const DailyChart = ({ points }: { points: DailyPoint[] }) => {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...points.map((p) => p.plays))
  const barWidth = (WIDTH - GAP * (points.length - 1)) / Math.max(1, points.length)
  const focus = active !== null ? points[active] : points.at(-1)

  return (
    <figure className="chart">
      <figcaption>
        <span>plays por día · 14 días</span>
        {focus ? (
          <span className="chart-readout">
            {dayLabel(focus.day)} · {focus.plays.toLocaleString('es-ES')} plays · {focus.listenHours.toFixed(1)} h
          </span>
        ) : null}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Plays por día en los últimos 14 días" onMouseLeave={() => setActive(null)}>
        <line x1={0} x2={WIDTH} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} className="chart-axis" />
        {points.map((point, i) => {
          const h = (point.plays / max) * (HEIGHT - 8)
          const x = i * (barWidth + GAP)
          return (
            <g key={point.day} onMouseEnter={() => setActive(i)}>
              {/* Hit target taller than the bar. */}
              <rect x={x} y={0} width={barWidth} height={HEIGHT} fill="transparent" />
              <rect x={x} y={HEIGHT - 1 - h} width={barWidth} height={Math.max(h, point.plays > 0 ? 1 : 0)} className={i === active ? 'chart-bar active' : 'chart-bar'} />
            </g>
          )
        })}
      </svg>
      <table className="sr-only">
        <caption>Plays y horas por día</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <th scope="row">{p.day}</th>
              <td>{p.plays} plays</td>
              <td>{p.listenHours.toFixed(1)} horas</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
