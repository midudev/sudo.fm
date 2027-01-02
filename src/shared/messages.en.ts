/**
 * Radio UI texts in English. Kept in its own file so the client only downloads
 * the language of the page it is rendering.
 */
export const en = {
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
  pause: 'Pause',
  previousTrack: 'Previous track',
  nextTrack: 'Next track',
  favorite: 'Favorite',
  favoriteTrack: (title: string) => `Favorite: ${title}`,
  save: 'Save to favorites',
  unsave: 'Remove from favorites',
  volume: 'Volume',
  volumeHint: 'Volume (↑ ↓, Shift + ↓ for the minimum, Shift + ↑ to go back)',
  mute: 'Mute',
  unmute: 'Unmute',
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
  atmosphereCopied: 'Atmosphere link copied',
  postcardSaved: 'Postcard saved',
  roomLinkCopied: 'Room link copied',
  roomJoined: (code: string) => `Joined room ${code}`,
  roomLeft: 'Left focus room',
  liveOn: 'Tuned to live broadcast',
  liveOff: 'Switched to personal radio',
  sessionDone: 'Session finished. Take a breather.',
  breakDone: 'Break finished. Back to focus.',

  // ── Panels ──
  tracksAndChannels: 'Tracks and channels',
  scenes: 'Scenes',
  scene: 'Scene',
  soundEffects: 'Sound effects',
  focus: 'Focus',
  focusLeft: (time: string) => `Focus, ${time} left`,
  breakLeft: (time: string) => `Break, ${time} left`,
  crtMode: 'CRT mode',
  crtOn: 'Turn on CRT mode',
  crtOff: 'Turn off CRT mode',
  pipMode: 'Mini player',
  pipOn: 'Open floating mini player',
  pipOff: 'Close floating mini player',
  close: 'Close',

  // ── Tracks ──
  channel: 'Channel',
  favorites: 'Favorites',
  favoritesEmpty: 'Save tracks with the heart icon or press L to build your favorites.',
  liveBroadcast: 'Live sync (same song for everyone)',
  liveBadge: 'LIVE',
  shareTitle: (title: string) => `${title} on sudo.fm`,
  copyLinkOf: (title: string) => `Copy link to ${title}`,
  copyAtmosphere: 'Share atmosphere',
  savePostcard: 'Save postcard',
  obsOverlay: 'OBS overlay',
  embedWidget: 'Embed widget',
  musicBy: 'Music by ',
  lastArtist: ' and ',
  licensedUnder: ', licensed under ',
  editsAndAmbience: '. On some tracks the volume was leveled or the silence at the end was trimmed. Ambience: ',
  keys: 'Keys: space pauses, ← → change track, ↑ ↓ turn the volume up and down, Shift + ↓ sets it to the minimum and Shift + ↑ brings it back, M mutes, L saves, S changes the scene, R rain, C café, F fire, V vinyl, B brown noise, E turns CRT mode on and off.',

  // ── Scenes ──
  followTimeOfDay: 'Follow time of day',
  sceneBy: (author: string) => `Scene by ${author}`,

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
  phaseFocus: 'Focus',
  phaseBreak: 'Break',
  autoCycle: 'Auto-switch focus & break',
  pauseOnEnd: 'Pause music when done',
  sessionsDone: (count: number) => `${count} ${count === 1 ? 'session' : 'sessions'} today`,
  timerNote: 'A bell rings when the time is up.',

  // ── Focus room ──
  focusRoom: 'Focus room',
  focusRoomHint: 'Sync music and Pomodoro with friends. No sign-up, no chat.',
  createRoom: 'Create room',
  copyRoomLink: 'Copy invite link',
  leaveRoom: 'Leave room',
  roomMembers: (count: number) => (count === 1 ? '1 person in room' : `${count} people in room`),
  roomCodeLabel: (code: string) => `Room ${code}`,

  // ── OBS / Embed ──
  obsCredits: 'CC BY 4.0 · sudo.fm',
  openFullRadio: 'Open sudo.fm',
}

export type Messages = typeof en
