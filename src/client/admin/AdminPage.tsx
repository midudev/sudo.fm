import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { AdminReport, AdminTrackRow, Period, SummaryWindow } from '../../shared/report.ts'
import type { Insight, TagRow } from '../../shared/tags.ts'
import { formatTag } from '../lib/format.ts'
import { session } from '../lib/storage.ts'
import { DailyChart } from './DailyChart.tsx'
import { SortableTable, type Column } from './SortableTable.tsx'
import './admin.css'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; report: AdminReport }
  | { kind: 'token' }
  | { kind: 'error'; message: string }

const pct = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`
const num = (value: number) => value.toLocaleString('es-ES')
const hours = (value: number) => (value < 10 ? value.toFixed(1) : num(Math.round(value)))
const change = (now: number, before: number): number | null => (before > 0 ? (now - before) / before : null)

const fetchReport = async (): Promise<LoadState> => {
  const token = session.get<string>('admin-token')
  try {
    const response = await fetch('/api/admin/stats', { headers: token ? { authorization: `Bearer ${token}` } : {} })
    const body = (await response.json().catch(() => ({}))) as Partial<AdminReport> & { error?: string; tokenAuth?: boolean }
    if (response.ok) return { kind: 'ready', report: body as AdminReport }
    if (response.status === 401 && body.tokenAuth) return { kind: 'token' }
    if (body.error === 'admin_not_configured') {
      return { kind: 'error', message: 'El panel no está configurado: protege /admin con Cloudflare Access (ACCESS_TEAM_DOMAIN + ACCESS_AUD) o define el secret ADMIN_TOKEN. Ver README.' }
    }
    return { kind: 'error', message: response.status === 403 ? 'Acceso denegado.' : `Error ${response.status}` }
  } catch {
    return { kind: 'error', message: 'No se pudo conectar con la API.' }
  }
}

export const AdminPage = () => {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  // Keeps showing the current report while reloading.
  const load = useCallback(() => fetchReport().then(setState), [])

  useEffect(() => {
    document.title = 'admin · sudo.fm'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.append(robots)
    let active = true
    void fetchReport().then((next) => {
      if (active) setState(next)
    })
    return () => {
      active = false
      robots.remove()
    }
  }, [])

  return (
    <div className="admin">
      <header className="admin-top">
        <a className="logo" href="/">sudo.fm</a>
        <span className="admin-crumb">/ admin</span>
        {state.kind === 'ready' ? (
          <span className="admin-meta">
            actualizado {new Date(state.report.generatedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
            <button type="button" className="text-button" onClick={() => void load()}>recargar</button>
          </span>
        ) : null}
      </header>

      {state.kind === 'loading' ? <p className="admin-loading">cargando…</p> : null}
      {state.kind === 'error' ? <p className="admin-error" role="alert">{state.message}</p> : null}
      {state.kind === 'token' ? (
        <TokenForm
          onSubmit={() => {
            setState({ kind: 'loading' })
            void load()
          }}
        />
      ) : null}
      {state.kind === 'ready' ? <Report report={state.report} /> : null}
    </div>
  )
}

const TokenForm = ({ onSubmit }: { onSubmit: () => void }) => {
  const [value, setValue] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    session.set('admin-token', value.trim())
    onSubmit()
  }
  return (
    <form className="token-form" onSubmit={submit}>
      <label htmlFor="admin-token">Token de administración</label>
      <p className="hint">Se guarda solo en esta pestaña (sessionStorage). Mejor aún: usa Cloudflare Access.</p>
      <div className="token-row">
        <input id="admin-token" type="password" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} required />
        <button type="submit" className="admin-button">entrar</button>
      </div>
    </form>
  )
}

const Report = ({ report }: { report: AdminReport }) => (
  <main className="admin-main">
    <Decision report={report} />
    <Summary report={report} />
    <TracksSection report={report} />
    <StylesSection tags={report.tags} insights={report.insights} />
    <p className="admin-footnote">
      Score 0–1 con suavizado bayesiano (pesos: escucha {report.config.weights.listen}, completas {report.config.weights.completion}, likes{' '}
      {report.config.weights.like}, replays {report.config.weights.replay}, skips −{report.config.weights.skip}). Una canción es LEARNING hasta{' '}
      {report.config.learningStarts} reproducciones y nunca se marca RETIRE? con menos de {report.config.retirementMinStarts}. Las ventanas usan
      horas UTC.
    </p>
  </main>
)

// ─── Decision ───────────────────────────────────────────────────────────────

const Decision = ({ report }: { report: AdminReport }) => {
  const onAir = report.tracks.filter((t) => t.playable)
  const best = onAir
    .filter((t) => t.assessment.status === 'GREAT' || t.assessment.status === 'GOOD')
    .sort((a, b) => b.assessment.score - a.assessment.score)
    .slice(0, 3)
  const retire = onAir.filter((t) => t.assessment.status === 'RETIRE?')
  const watch = onAir.filter((t) => t.assessment.status === 'WATCH')
  const learning = onAir.filter((t) => t.assessment.status === 'NEW' || t.assessment.status === 'LEARNING')
  const pending = report.tracks.filter((t) => t.rightsStatus === 'pending')
  const goodStyles = report.insights.filter((i) => i.better).slice(0, 3)

  return (
    <section className="admin-section decision" aria-labelledby="decision-title">
      <h2 id="decision-title">¿Qué genero más? ¿Qué sustituyo?</h2>
      <div className="decision-grid">
        <div>
          <h3>Genera más como</h3>
          {best.length || goodStyles.length ? (
            <ul>
              {best.map((t) => (
                <li key={t.id}>
                  <strong>{t.title}</strong> <span className="dim">score {t.assessment.score.toFixed(2)} · {[...t.genres, ...t.moods].map(formatTag).join(', ')}</span>
                </li>
              ))}
              {goodStyles.map((i) => (
                <li key={`${i.tag}-${i.metric}`} className="dim">{insightText(i)}</li>
              ))}
            </ul>
          ) : (
            <p className="dim">Aún no hay datos suficientes. Cada canción necesita ~{report.config.learningStarts} reproducciones.</p>
          )}
        </div>
        <div>
          <h3>Considera sustituir</h3>
          {retire.length ? (
            <ul>
              {retire.map((t) => (
                <li key={t.id}>
                  <strong>{t.title}</strong> <span className="dim">{retireReasons(t)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dim">Ninguna canción cumple los criterios de retirada.</p>
          )}
          {watch.length ? <p className="dim">En observación: {watch.map((t) => t.title).join(', ')}</p> : null}
        </div>
        <div>
          <h3>Estado del catálogo</h3>
          <ul className="plain">
            <li>{onAir.length} en antena</li>
            <li>{learning.length} aprendiendo (NEW / LEARNING)</li>
            <li>{pending.length} pendientes de revisar derechos</li>
            <li>{report.tracks.filter((t) => !t.active).length} desactivadas</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

const retireReasons = (t: AdminTrackRow) => {
  const p = t.periods.all
  return `${num(t.assessment.sampleSize)} plays · skip ${pct(p.skip30Rate)} · escucha ${pct(p.listenRatio)} · score ${t.assessment.score.toFixed(2)}`
}

// ─── Summary ────────────────────────────────────────────────────────────────

const Summary = ({ report }: { report: AdminReport }) => {
  const { last24h, last7d, prev7d } = report.summary
  const rows: { label: string; get: (w: SummaryWindow) => number; format: (v: number) => string; higherIsBetter: boolean }[] = [
    { label: 'plays', get: (w) => w.plays, format: num, higherIsBetter: true },
    { label: 'plays válidos (≥10 s)', get: (w) => w.validPlays, format: num, higherIsBetter: true },
    { label: 'sesiones', get: (w) => w.sessions, format: num, higherIsBetter: true },
    { label: 'horas escuchadas', get: (w) => w.listenHours, format: hours, higherIsBetter: true },
    { label: 'likes', get: (w) => w.likes, format: num, higherIsBetter: true },
    { label: 'skips (<30 s)', get: (w) => w.skips, format: num, higherIsBetter: false },
    { label: 'skip rate', get: (w) => w.skipRate, format: (v) => pct(v, 1), higherIsBetter: false },
    { label: 'completion rate', get: (w) => w.completionRate, format: (v) => pct(v, 1), higherIsBetter: true },
  ]

  return (
    <section className="admin-section" aria-labelledby="summary-title">
      <h2 id="summary-title">Resumen</h2>
      <div className="tiles">
        <Tile label="plays · 24 h" value={num(last24h.plays)} />
        <Tile label="horas · 24 h" value={hours(last24h.listenHours)} />
        <Tile label="likes · 24 h" value={num(last24h.likes)} />
        <Tile label="skips · 24 h" value={num(last24h.skips)} />
        <Tile label="completion · 24 h" value={pct(last24h.completionRate)} />
      </div>

      <div className="summary-grid">
        <div className="table-wrap">
          <table className="compare">
            <caption>Últimos 7 días frente a los 7 anteriores</caption>
            <thead>
              <tr>
                <th scope="col">métrica</th>
                <th scope="col" className="num">últimos 7 d</th>
                <th scope="col" className="num">7 d anteriores</th>
                <th scope="col" className="num">cambio</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td className="num">{row.format(row.get(last7d))}</td>
                  <td className="num dim">{row.format(row.get(prev7d))}</td>
                  <td className="num">
                    <Delta value={change(row.get(last7d), row.get(prev7d))} higherIsBetter={row.higherIsBetter} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DailyChart points={report.daily} />
      </div>
    </section>
  )
}

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="tile">
    <span className="tile-value">{value}</span>
    <span className="tile-label">{label}</span>
  </div>
)

const Delta = ({ value, higherIsBetter }: { value: number | null; higherIsBetter: boolean }) => {
  if (value === null || !Number.isFinite(value)) return <span className="dim">—</span>
  if (Math.abs(value) < 0.005) return <span className="dim">= 0%</span>
  const good = higherIsBetter ? value > 0 : value < 0
  return (
    <span className={good ? 'delta good' : 'delta bad'}>
      {value > 0 ? '▲ +' : '▼ −'}
      {pct(Math.abs(value))}
    </span>
  )
}

// ─── Tracks ─────────────────────────────────────────────────────────────────

const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'todo' },
  { id: 'last7d', label: 'últimos 7 d' },
  { id: 'prev7d', label: '7 d anteriores' },
]

const scoreDelta = (t: AdminTrackRow): number | null =>
  t.periods.last7d.starts >= 10 && t.periods.prev7d.starts >= 10 ? t.periods.last7d.score - t.periods.prev7d.score : null

const TracksSection = ({ report }: { report: AdminReport }) => {
  const [period, setPeriod] = useState<Period>('all')

  const columns = useMemo<Column<AdminTrackRow>[]>(
    () => [
      {
        id: 'title',
        label: 'canción',
        sort: (t) => t.title.toLowerCase(),
        render: (t) => (
          <>
            <span className="track-title">{t.title}</span>
            <span className="track-tags">{[...t.genres, ...t.moods].map(formatTag).join(' · ')}</span>
          </>
        ),
      },
      { id: 'status', label: 'estado', sort: (t) => STATUS_ORDER.indexOf(t.assessment.status), render: (t) => <StatusBadges track={t} /> },
      { id: 'plays', label: 'plays', numeric: true, sort: (t) => t.periods[period].starts, render: (t) => num(t.periods[period].starts) },
      { id: 'hours', label: 'horas', numeric: true, sort: (t) => t.periods[period].listenHours, render: (t) => hours(t.periods[period].listenHours) },
      { id: 'listen', label: 'escucha media', numeric: true, sort: (t) => t.periods[period].listenRatio, render: (t) => <Bar value={t.periods[period].listenRatio} /> },
      { id: 'skip10', label: 'skip <10 s', numeric: true, sort: (t) => t.periods[period].skip10Rate, render: (t) => pct(t.periods[period].skip10Rate) },
      { id: 'skip30', label: 'skip <30 s', numeric: true, sort: (t) => t.periods[period].skip30Rate, render: (t) => pct(t.periods[period].skip30Rate) },
      { id: 'complete', label: 'completas', numeric: true, sort: (t) => t.periods[period].completionRate, render: (t) => pct(t.periods[period].completionRate) },
      { id: 'likes', label: 'likes', numeric: true, sort: (t) => t.periods[period].likes, render: (t) => num(t.periods[period].likes) },
      { id: 'likeRate', label: 'like rate', numeric: true, sort: (t) => t.periods[period].likeRate, render: (t) => pct(t.periods[period].likeRate, 1) },
      { id: 'replays', label: 'replays', numeric: true, sort: (t) => t.periods[period].replays, render: (t) => num(t.periods[period].replays) },
      { id: 'score', label: 'score', numeric: true, sort: (t) => t.periods[period].score, render: (t) => t.periods[period].score.toFixed(2) },
      {
        id: 'trend',
        label: 'Δ score 7 d',
        numeric: true,
        sort: (t) => scoreDelta(t) ?? -Infinity,
        render: (t) => {
          const delta = scoreDelta(t)
          return delta === null ? <span className="dim">—</span> : <span className={delta >= 0 ? 'delta good' : 'delta bad'}>{delta >= 0 ? '+' : '−'}{Math.abs(delta).toFixed(2)}</span>
        },
      },
      { id: 'sample', label: 'muestra', numeric: true, sort: (t) => t.assessment.sampleSize, render: (t) => num(t.assessment.sampleSize) },
    ],
    [period],
  )

  return (
    <section className="admin-section" aria-labelledby="tracks-title">
      <div className="section-head">
        <h2 id="tracks-title">Canciones</h2>
        <div className="segmented" role="radiogroup" aria-label="Periodo">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={period === p.id} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {report.tracks.length ? (
        <SortableTable caption="Métricas por canción" rows={report.tracks} columns={columns} rowKey={(t) => t.id} initialSort={{ id: 'score', direction: 'desc' }} />
      ) : (
        <p className="dim">El catálogo está vacío. Añade canciones con <code>pnpm add-track</code>.</p>
      )}
    </section>
  )
}

const STATUS_ORDER = ['RETIRE?', 'WATCH', 'LEARNING', 'NEW', 'GOOD', 'GREAT']

const StatusBadges = ({ track }: { track: AdminTrackRow }) => (
  <span className="badges">
    <span className="badge" data-status={track.assessment.status}>{track.assessment.status}</span>
    {track.rightsStatus === 'pending' ? <span className="badge" data-status="pending">derechos pendientes</span> : null}
    {!track.active ? <span className="badge" data-status="off">desactivada</span> : null}
  </span>
)

const Bar = ({ value }: { value: number }) => (
  <span className="bar-cell">
    <span className="bar" aria-hidden="true">
      <span style={{ width: `${Math.min(100, value * 100)}%` }} />
    </span>
    {pct(value)}
  </span>
)

// ─── Styles ─────────────────────────────────────────────────────────────────

const KIND_LABEL: Record<TagRow['kind'], string> = { genre: 'género', mood: 'mood', preset: 'preset', combo: 'combinación' }

const tagName = (tag: string) => (tag.startsWith('preset:') ? `el preset ${tag.slice(7)}` : tag.split(' + ').map(formatTag).join(' y '))

const insightText = (i: Insight): string => {
  const amount = pct(Math.abs(i.relative))
  const more = i.relative > 0
  const subject = `Las canciones con ${tagName(i.tag)}`
  switch (i.metric) {
    case 'skipRate':
      return `${subject} tienen un ${amount} ${more ? 'más' : 'menos'} de skips (${pct(i.value)} vs ${pct(i.restValue)}).`
    case 'listenRatio':
      return `${subject} se escuchan un ${amount} ${more ? 'más' : 'menos'} (${pct(i.value)} vs ${pct(i.restValue)} de cada tema).`
    case 'completionRate':
      return `${subject} se completan un ${amount} ${more ? 'más' : 'menos'} (${pct(i.value)} vs ${pct(i.restValue)}).`
    case 'likeRate':
      return `${subject} reciben un ${amount} ${more ? 'más' : 'menos'} de likes por sesión (${pct(i.value, 1)} vs ${pct(i.restValue, 1)}).`
  }
}

const StylesSection = ({ tags, insights }: { tags: TagRow[]; insights: Insight[] }) => {
  const columns: Column<TagRow>[] = [
    { id: 'tag', label: 'tag', sort: (r) => r.tag, render: (r) => (r.tag.startsWith('preset:') ? r.tag.slice(7) : r.tag) },
    { id: 'kind', label: 'tipo', sort: (r) => r.kind, render: (r) => <span className="dim">{KIND_LABEL[r.kind]}</span> },
    { id: 'tracks', label: 'canciones', numeric: true, sort: (r) => r.tracks, render: (r) => num(r.tracks) },
    { id: 'plays', label: 'plays', numeric: true, sort: (r) => r.starts, render: (r) => num(r.starts) },
    { id: 'listen', label: 'escucha media', numeric: true, sort: (r) => r.listenRatio, render: (r) => <Bar value={r.listenRatio} /> },
    { id: 'skip', label: 'skip <30 s', numeric: true, sort: (r) => r.skipRate, render: (r) => pct(r.skipRate) },
    {
      id: 'skipVsRest',
      label: 'skips vs resto',
      numeric: true,
      sort: (r) => change(r.skipRate, r.rest.skipRate) ?? 0,
      render: (r) => <Delta value={r.rest.starts > 0 ? change(r.skipRate, r.rest.skipRate) : null} higherIsBetter={false} />,
    },
    { id: 'complete', label: 'completas', numeric: true, sort: (r) => r.completionRate, render: (r) => pct(r.completionRate) },
    { id: 'likeRate', label: 'like rate', numeric: true, sort: (r) => r.likeRate, render: (r) => pct(r.likeRate, 1) },
  ]

  return (
    <section className="admin-section" aria-labelledby="styles-title">
      <h2 id="styles-title">Estilos</h2>
      {insights.length ? (
        <ul className="insights">
          {insights.map((i) => (
            <li key={`${i.tag}-${i.metric}`} data-better={i.better || undefined}>
              {insightText(i)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="dim">Sin diferencias estadísticamente claras todavía (se necesitan ≥50 plays por grupo).</p>
      )}
      {tags.length ? (
        <SortableTable caption="Métricas por tag (todo el histórico)" rows={tags} columns={columns} rowKey={(r) => r.tag} initialSort={{ id: 'plays', direction: 'desc' }} />
      ) : null}
    </section>
  )
}

