/** Self-contained HTML page with copy buttons for the open Suno orders. */
import { slugify } from '../src/shared/catalog.ts'
import type { SunoOrder } from '../src/shared/suno.ts'

const escape = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

const card = (order: SunoOrder, index: number) => `
  <article data-key="${slugify(order.title)}">
    <header>
      <span class="n">${index + 1}</span>
      <h2>${escape(order.title)}</h2>
      <button type="button" data-copy="${escape(order.title)}">Copiar título</button>
      <label class="done"><input type="checkbox"> hecha</label>
    </header>
    <p class="meta">${escape(order.preset)} · ${escape(order.variation)} · ${order.bpm} BPM · ${escape([...order.genres, ...order.moods].join(', '))}</p>
    <div class="row">
      <p class="prompt">${escape(order.prompt)}</p>
      <button type="button" data-copy="${escape(order.prompt)}">Copiar estilo</button>
    </div>
  </article>`

export const renderQueuePage = (orders: readonly SunoOrder[], excludeStyles: string): string => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Suno queue</title>
<style>
  :root { --bg: #f6f2ea; --card: #fffdf8; --fg: #211d18; --muted: #6e6559; --line: #e3dccf; --accent: #b4651c; --done: #3f7d4e; color-scheme: light; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #15130f; --card: #1e1b16; --fg: #ece6db; --muted: #a0968a; --line: #332e26; --accent: #e09a4f; --done: #7fbf8c; color-scheme: dark; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.5 ui-sans-serif, system-ui, sans-serif; }
  .wrap { max-width: 860px; margin: 0 auto; padding: 32px 16px 64px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  ol.steps { color: var(--muted); padding-left: 20px; margin: 8px 0 20px; }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
  .exclude, article { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .row { display: flex; gap: 12px; align-items: flex-start; }
  .row > p, .row > code { flex: 1; margin: 0; overflow-wrap: anywhere; }
  article header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  article h2 { font-size: 17px; margin: 0; flex: 1; min-width: 10ch; }
  .n { color: var(--muted); font-variant-numeric: tabular-nums; min-width: 2ch; }
  .meta { color: var(--muted); font-size: 13px; margin: 6px 0 10px; }
  .prompt { font-size: 14px; }
  button { font: inherit; font-size: 13px; padding: 6px 10px; border-radius: 7px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); cursor: pointer; white-space: nowrap; }
  button:hover { border-color: var(--accent); }
  button.copied { border-color: var(--done); color: var(--done); }
  .done { color: var(--muted); font-size: 13px; display: flex; gap: 4px; align-items: center; cursor: pointer; }
  article.is-done { opacity: .45; }
  .empty { color: var(--muted); }
  @media (max-width: 560px) { .row { flex-direction: column; } }
</style>
</head>
<body>
<div class="wrap">
  <h1>Suno queue · ${orders.length} ${orders.length === 1 ? 'canción' : 'canciones'}</h1>
  <ol class="steps">
    <li>En Suno: <b>Create → Custom</b> e <b>Instrumental</b> activado. Letra vacía.</li>
    <li>Pega los estilos a excluir (abajo) en <b>Exclude styles</b>.</li>
    <li>Por cada tarjeta: copia el título y el estilo tal cual, genera, escucha las dos variantes enteras y descarga el MP3 de la mejor (o de ninguna).</li>
    <li>Cuando acabes: <code>pnpm suno:import --plan &lt;tu plan&gt;</code></li>
  </ol>
  <div class="exclude row">
    <code>${escape(excludeStyles)}</code>
    <button type="button" data-copy="${escape(excludeStyles)}">Copiar exclusiones</button>
  </div>
  ${orders.length > 0 ? orders.map(card).join('') : '<p class="empty">Cola vacía. Genera una tanda con <code>pnpm suno:batch</code>.</p>'}
</div>
<script>
  const store = {
    get(key) { try { return localStorage.getItem('suno-done:' + key) === '1' } catch { return false } },
    set(key, on) { try { on ? localStorage.setItem('suno-done:' + key, '1') : localStorage.removeItem('suno-done:' + key) } catch {} },
  }
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return }
    catch {
      const area = Object.assign(document.createElement('textarea'), { value: text })
      document.body.append(area); area.select(); document.execCommand('copy'); area.remove()
    }
  }
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-copy]')
    if (!button) return
    await copy(button.dataset.copy)
    const label = button.textContent
    button.classList.add('copied'); button.textContent = 'Copiado'
    setTimeout(() => { button.classList.remove('copied'); button.textContent = label }, 1200)
  })
  for (const article of document.querySelectorAll('article')) {
    const box = article.querySelector('input[type=checkbox]')
    const sync = () => article.classList.toggle('is-done', box.checked)
    box.checked = store.get(article.dataset.key)
    sync()
    box.addEventListener('change', () => { store.set(article.dataset.key, box.checked); sync() })
  }
</script>
</body>
</html>
`
