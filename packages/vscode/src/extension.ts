import * as vscode from 'vscode'

const CHANNELS = [
  { id: 'all', label: 'All', description: 'Smart radio with the full lofi selection' },
  { id: 'study', label: 'Study', description: 'Calm focus for reading or coding' },
  { id: 'beats', label: 'Beats', description: 'Boom bap & lofi grooves for coding' },
  { id: 'rain', label: 'Rain', description: 'Soft piano and cozy rainy moods' },
  { id: 'night', label: 'Night', description: 'Late-night jazz hop & Rhodes' },
  { id: 'ambient', label: 'Ambient', description: 'Slow ambient textures & soft piano' },
] as const

type ChannelId = (typeof CHANNELS)[number]['id']

interface WebviewStateMessage {
  type: 'state'
  playing: boolean
  title: string
  artist: string
  channel: ChannelId
}

export function activate(context: vscode.ExtensionContext): void {
  let panel: vscode.WebviewPanel | undefined
  let currentChannel: ChannelId = 'beats'
  let playing = false
  let currentTitle = 'sudo.fm'

  // ── Status Bar: Radio ──
  const radioBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 95)
  radioBar.command = 'sudoFm.toggle'
  radioBar.tooltip = 'sudo.fm — Click to play/pause (run "sudo.fm: Open Radio Panel" for controls)'
  const updateRadioBar = () => {
    radioBar.text = playing ? `$(debug-pause) ${currentTitle}` : `$(play) ${currentTitle}`
  }
  updateRadioBar()
  radioBar.show()

  // ── Status Bar: Focus Timer ──
  const timerBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 94)
  timerBar.command = 'sudoFm.startTimer'
  timerBar.tooltip = 'sudo.fm Focus Timer'
  let timerEndsAt: number | null = null
  let timerInterval: ReturnType<typeof setInterval> | undefined

  const stopTimer = () => {
    timerEndsAt = null
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = undefined
    }
    timerBar.hide()
  }

  const startTimer = (minutes: number) => {
    stopTimer()
    timerEndsAt = Date.now() + minutes * 60_000
    const tick = () => {
      if (timerEndsAt === null) return
      const left = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000))
      const m = Math.floor(left / 60)
      const s = left % 60
      timerBar.text = `$(watch) ${m}:${String(s).padStart(2, '0')}`
      timerBar.show()
      if (left <= 0) {
        stopTimer()
        void vscode.window.showInformationMessage('sudo.fm: Focus session finished! Take a breather.')
      }
    }
    tick()
    timerInterval = setInterval(tick, 1000)
  }

  const ensurePanel = (reveal = true): vscode.WebviewPanel => {
    if (panel) {
      if (reveal) panel.reveal(vscode.ViewColumn.Beside, true)
      return panel
    }
    panel = vscode.window.createWebviewPanel(
      'sudoFmRadio',
      'sudo.fm',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true, retainContextWhenHidden: true },
    )
    panel.webview.html = renderWebviewHtml(currentChannel)
    panel.webview.onDidReceiveMessage((msg: WebviewStateMessage) => {
      if (msg?.type !== 'state') return
      playing = msg.playing
      currentTitle = msg.title || 'sudo.fm'
      currentChannel = msg.channel
      updateRadioBar()
    })
    panel.onDidDispose(() => {
      panel = undefined
      playing = false
      updateRadioBar()
    })
    return panel
  }

  context.subscriptions.push(
    radioBar,
    timerBar,
    { dispose: stopTimer },
    vscode.commands.registerCommand('sudoFm.open', () => {
      ensurePanel(true)
    }),
    vscode.commands.registerCommand('sudoFm.toggle', () => {
      const target = ensurePanel(false)
      void target.webview.postMessage({ type: 'toggle' })
    }),
    vscode.commands.registerCommand('sudoFm.next', () => {
      const target = ensurePanel(false)
      void target.webview.postMessage({ type: 'next' })
    }),
    vscode.commands.registerCommand('sudoFm.switchChannel', async () => {
      const pick = await vscode.window.showQuickPick(
        CHANNELS.map((c) => ({ label: c.label, description: c.description, id: c.id })),
        { placeHolder: 'Choose a sudo.fm channel' },
      )
      if (!pick) return
      currentChannel = pick.id
      const target = ensurePanel(false)
      void target.webview.postMessage({ type: 'channel', channel: pick.id })
    }),
    vscode.commands.registerCommand('sudoFm.startTimer', async () => {
      const pick = await vscode.window.showQuickPick(
        [
          { label: '25 min — Focus', minutes: 25 },
          { label: '50 min — Deep Focus', minutes: 50 },
          { label: '5 min — Break', minutes: 5 },
          { label: 'Stop Timer', minutes: 0 },
        ],
        { placeHolder: 'sudo.fm Focus Timer' },
      )
      if (!pick) return
      if (pick.minutes === 0) stopTimer()
      else startTimer(pick.minutes)
    }),
  )
}

export function deactivate(): void {
  // Handled via context.subscriptions.
}

function renderWebviewHtml(initialChannel: ChannelId): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src https://sudo.fm; media-src https://audio.sudo.fm https://sudo.fm;" />
<style>
  body { margin: 0; padding: 20px; background: #0d0b18; color: #f6efe2; font: 400 13px/1.5 ui-monospace, Menlo, monospace; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .sub { color: #c4b7ab; margin: 0 0 16px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  button { padding: 8px 14px; border: 1px solid #5b4f80; background: #161326; color: #f6efe2; font: inherit; cursor: pointer; }
  button.primary { background: #f6efe2; color: #0d0b18; border-color: #f6efe2; }
  button[aria-pressed="true"] { border-color: #f6efe2; text-decoration: underline; }
  .vol { width: 100%; accent-color: #f6efe2; }
</style>
</head>
<body>
  <h1 id="title">sudo.fm</h1>
  <p class="sub" id="artist">Loading catalog…</p>
  <div class="row">
    <button id="play" class="primary">Play</button>
    <button id="next">Next →</button>
    <button id="openWeb">Open sudo.fm</button>
  </div>
  <div class="row" id="channels"></div>
  <label>Volume <input id="vol" class="vol" type="range" min="0" max="100" value="80" /></label>
  <audio id="audio" crossorigin="anonymous"></audio>
<script>
  const vscode = acquireVsCodeApi();
  const audio = document.getElementById('audio');
  const titleEl = document.getElementById('title');
  const artistEl = document.getElementById('artist');
  const playBtn = document.getElementById('play');
  const nextBtn = document.getElementById('next');
  const volInput = document.getElementById('vol');
  const channelsEl = document.getElementById('channels');
  const CHANNELS = [
    { id: 'all', label: 'All', tags: [] },
    { id: 'study', label: 'Study', tags: ['focus','calm','study','warm','chillhop','mellow'] },
    { id: 'beats', label: 'Beats', tags: ['boom-bap','hip-hop','bossa','groove','upbeat'] },
    { id: 'rain', label: 'Rain', tags: ['rainy','piano','nostalgic','cozy','dreamy'] },
    { id: 'night', label: 'Night', tags: ['late-night','jazz-hop','rhodes','jazz','nocturnal'] },
    { id: 'ambient', label: 'Ambient', tags: ['ambient','piano','downtempo','dreamy'] },
  ];
  let tracks = [];
  let channel = ${JSON.stringify(initialChannel)};
  let current = null;

  const pool = () => {
    const def = CHANNELS.find(c => c.id === channel);
    if (!def || def.tags.length === 0) return tracks;
    const m = tracks.filter(t => [...(t.genres||[]), ...(t.moods||[])].some(tag => def.tags.includes(tag)));
    return m.length ? m : tracks;
  };

  const report = () => {
    playBtn.textContent = audio.paused ? 'Play' : 'Pause';
    vscode.postMessage({ type: 'state', playing: !audio.paused, title: current ? current.title : 'sudo.fm', artist: current?.artist || 'sudo.fm', channel });
  };

  const playNext = (autoPlay = true) => {
    const list = pool();
    if (!list.length) return;
    const filtered = list.filter(t => t.id !== current?.id);
    current = (filtered.length ? filtered : list)[Math.floor(Math.random() * (filtered.length || list.length))];
    audio.src = current.src.startsWith('http') ? current.src : 'https://sudo.fm' + current.src;
    titleEl.textContent = current.title;
    artistEl.textContent = current.artist || 'sudo.fm · CC BY 4.0';
    if (autoPlay) void audio.play().catch(() => {});
    report();
  };

  const renderChannels = () => {
    channelsEl.replaceChildren(...CHANNELS.map(c => {
      const btn = document.createElement('button');
      btn.textContent = c.label;
      btn.setAttribute('aria-pressed', String(c.id === channel));
      btn.onclick = () => { channel = c.id; renderChannels(); playNext(!audio.paused); };
      return btn;
    }));
  };

  playBtn.onclick = () => { if (!current) playNext(true); else if (audio.paused) void audio.play(); else audio.pause(); };
  nextBtn.onclick = () => playNext(true);
  document.getElementById('openWeb').onclick = () => { window.open('https://sudo.fm/?channel=' + channel, '_blank'); };
  volInput.oninput = () => { audio.volume = Number(volInput.value) / 100; };
  audio.volume = 0.8;
  audio.addEventListener('play', report);
  audio.addEventListener('pause', report);
  audio.addEventListener('ended', () => playNext(true));

  window.addEventListener('message', ({ data }) => {
    if (data?.type === 'toggle') playBtn.click();
    if (data?.type === 'next') playNext(true);
    if (data?.type === 'channel') { channel = data.channel; renderChannels(); playNext(true); }
  });

  renderChannels();
  fetch('https://sudo.fm/catalog.json').then(r => r.json()).then(d => {
    tracks = d.tracks || [];
    playNext(false);
  }).catch(() => { artistEl.textContent = 'Could not reach sudo.fm'; });
</script>
</body>
</html>`
}
