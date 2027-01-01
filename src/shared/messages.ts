/**
 * Every text of the radio. The client bundles this file, so the text of the
 * plain pages lives in `pages.ts`. Names of scenes, channels and sounds are next
 * to their definitions.
 */
import type { Lang } from './i18n.ts'

const en = {
  // ── Start screen ──
  listen: 'Listen',
  /** Before the key, which goes in its own box. */
  clickOrPress: 'Click or press ',
  spaceKey: 'space',
  tapScreen: 'Tap the screen',
  tagline: 'Lofi radio for studying and working',
  songCount: (count: number) => `${count} instrumental songs, no vocals and no ads.`,
  channelsAndSongs: 'Channels and songs',
  noScript: 'sudo.fm needs JavaScript to play music.',

  // ── Player ──
  player: 'Player',
  offAir: 'Off air',
  tuning: 'Tuning in…',
  loading: 'Loading…',
  play: 'Play',
  playHint: 'Play (space)',
  pause: 'Pause',
  pauseHint: 'Pause (space)',
  previousTrack: 'Previous track',
  previousHint: 'Previous (←)',
  nextTrack: 'Next track',
  nextHint: 'Next (→)',
  favorite: 'Favorite',
  favoriteTrack: (title: string) => `Favorite: ${title}`,
  saveHint: 'Save to favorites (L)',
  unsaveHint: 'Remove from favorites (L)',
  volume: 'Volume',
  volumeHint: 'Volume (↑ ↓, Shift + ↓ for the minimum, Shift + ↑ to go back)',
  mute: 'Mute',
  muteHint: 'Mute (M)',
  unmute: 'Unmute',
  unmuteHint: 'Unmute (M)',
  muted: 'muted',
  trackPosition: 'Track position',
  positionOf: (position: string, duration: string) => `${position} of ${duration}`,
  minutes: (count: number) => `${count} minute${count === 1 ? '' : 's'}`,
  seconds: (count: number) => `${count} second${count === 1 ? '' : 's'}`,
  nowPlaying: (title: string, artist?: string) => `Now playing: ${title}${artist ? ` by ${artist}` : ''}`,
  visitorsOnline: (count: number, formatted: string) => (count === 1 ? '1 visitor online' : `${formatted} visitors online`),

  // ── Notices ──
  pressPlay: 'Press play or the space bar to listen',
  retuning: 'Signal lost. Tuning back in…',
  signalLost: 'Signal lost. Check your connection and press play.',
  trackUnavailable: 'That track is not available. Tuning in to another one.',
  volumeAt: (percent: number) => `Volume ${percent}%`,
  linkCopied: 'Link copied',
  sessionDone: 'Session finished. Take a breather.',

  // ── Panels ──
  tracksAndChannels: 'Tracks and channels',
  scenes: 'Scenes',
  scene: 'Scene',
  soundEffects: 'Sound effects',
  focus: 'Focus',
  focusLeft: (time: string) => `Focus, ${time} left`,
  crtMode: 'CRT mode',
  crtOnHint: 'Turn on CRT mode (E)',
  crtOffHint: 'Turn off CRT mode (E)',
  close: 'Close',

  // ── Tracks ──
  channel: 'Channel',
  shareTitle: (title: string) => `${title} on sudo.fm`,
  copyLinkOf: (title: string) => `Copy link to ${title}`,
  musicBy: 'Music by ',
  lastArtist: ' and ',
  licensedUnder: ', licensed under ',
  editsAndAmbience: '. On some tracks the volume was leveled or the silence at the end was trimmed. Ambience: ',
  keys: 'Keys: space pauses, ← → change track, ↑ ↓ turn the volume up and down, Shift + ↓ sets it to the minimum and Shift + ↑ brings it back, M mutes, L saves, S changes the scene, E turns CRT mode on and off.',

  // ── Sounds ──
  key: (key: string) => `Key ${key}`,
  volumeOf: (sound: string) => `${sound} volume`,
  off: 'off',
  turnOff: 'Turn off',
  followScene: 'Use the ones of each scene',

  // ── Focus timer ──
  duration: 'Duration',
  start: 'Start',
  resume: 'Resume',
  restart: 'Restart',
  timerNote: 'A bell rings when the time is up. The music keeps playing.',
}

export type Messages = typeof en

const es: Messages = {
  listen: 'Escuchar',
  clickOrPress: 'Haz clic o pulsa ',
  spaceKey: 'espacio',
  tapScreen: 'Toca la pantalla',
  tagline: 'Radio lo-fi para estudiar y trabajar',
  songCount: (count) => `${count} canciones instrumentales, sin voces ni anuncios.`,
  channelsAndSongs: 'Canales y canciones',
  noScript: 'sudo.fm necesita JavaScript para reproducir música.',

  player: 'Reproductor',
  offAir: 'Fuera del aire',
  tuning: 'Sintonizando…',
  loading: 'Cargando…',
  play: 'Reproducir',
  playHint: 'Reproducir (espacio)',
  pause: 'Pausar',
  pauseHint: 'Pausar (espacio)',
  previousTrack: 'Pista anterior',
  previousHint: 'Anterior (←)',
  nextTrack: 'Pista siguiente',
  nextHint: 'Siguiente (→)',
  favorite: 'Favorita',
  favoriteTrack: (title) => `Favorita: ${title}`,
  saveHint: 'Guardar en favoritas (L)',
  unsaveHint: 'Quitar de favoritas (L)',
  volume: 'Volumen',
  volumeHint: 'Volumen (↑ ↓, mayús + ↓ al mínimo, mayús + ↑ lo recupera)',
  mute: 'Silenciar',
  muteHint: 'Silenciar (M)',
  unmute: 'Activar sonido',
  unmuteHint: 'Activar sonido (M)',
  muted: 'silenciado',
  trackPosition: 'Posición de la pista',
  positionOf: (position, duration) => `${position} de ${duration}`,
  minutes: (count) => `${count} minuto${count === 1 ? '' : 's'}`,
  seconds: (count) => `${count} segundo${count === 1 ? '' : 's'}`,
  nowPlaying: (title, artist) => `Sonando ahora: ${title}${artist ? ` de ${artist}` : ''}`,
  visitorsOnline: (count, formatted) => (count === 1 ? '1 visitante online' : `${formatted} visitantes online`),

  pressPlay: 'Pulsa play o la barra espaciadora para escuchar',
  retuning: 'Señal perdida. Resintonizando…',
  signalLost: 'Señal perdida. Revisa tu conexión y pulsa play.',
  trackUnavailable: 'Esa pista no está disponible. Sintonizando otra.',
  volumeAt: (percent) => `Volumen ${percent} %`,
  linkCopied: 'Enlace copiado',
  sessionDone: 'Sesión terminada. Tómate un respiro.',

  tracksAndChannels: 'Pistas y canales',
  scenes: 'Escenas',
  scene: 'Escena',
  soundEffects: 'Efectos de sonido',
  focus: 'Enfoque',
  focusLeft: (time) => `Enfoque, quedan ${time}`,
  crtMode: 'Modo CRT',
  crtOnHint: 'Poner el modo CRT (E)',
  crtOffHint: 'Quitar el modo CRT (E)',
  close: 'Cerrar',

  channel: 'Canal',
  shareTitle: (title) => `${title} en sudo.fm`,
  copyLinkOf: (title) => `Copiar enlace de ${title}`,
  musicBy: 'Música de ',
  lastArtist: ' y ',
  licensedUnder: ', con licencia ',
  editsAndAmbience: '. En algunas pistas se ha igualado el volumen o recortado el silencio final. Ambiente: ',
  keys: 'Teclas: espacio pausa, ← → cambian de pista, ↑ ↓ suben y bajan el volumen, mayús + ↓ lo deja al mínimo y mayús + ↑ lo recupera, M silencia, L guarda, S cambia de escena, E activa el modo CRT.',

  key: (key) => `Tecla ${key}`,
  volumeOf: (sound) => `Volumen de ${sound}`,
  off: 'apagado',
  turnOff: 'Quitar',
  followScene: 'Poner los de cada escena',

  duration: 'Duración',
  start: 'Empezar',
  resume: 'Seguir',
  restart: 'Reiniciar',
  timerNote: 'Una campana te avisa al terminar. La música sigue sonando.',
}

export const MESSAGES: Readonly<Record<Lang, Messages>> = { en, es }
