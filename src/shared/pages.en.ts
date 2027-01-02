/** Text of the pages in English. Only the build reads it, through `pages.ts`. */
import type { PageTexts } from './pages.ts'

export const PAGES_EN: PageTexts = {
  home: {
    title: 'Lofi radio for studying and working, no ads | sudo.fm',
    description:
      'Free lofi radio to study, code and focus. Instrumental music with no vocals and no ads, pixel art scenes and the sound of rain, a café or a campfire.',
    imageAlt: 'Pixel art scene from sudo.fm, lofi radio for studying and working',
  },
  channels: {
    study: {
      title: 'Lofi music for studying and focusing | sudo.fm',
      description:
        'Lofi for studying: calm, instrumental chillhop with no lyrics and no ads to interrupt you. Free, no sign-up, and with a 25 or 50 minute focus timer.',
      imageAlt: 'Someone reads late at night in a huge library, in pixel art',
      heading: 'Lofi for studying',
      lead: 'Calm music with no lyrics for reading, writing papers or getting ready for an exam. Press play and it keeps going for as long as you need.',
      features: [
        {
          icon: 'keys',
          title: 'Soft piano and chillhop, no vocals',
          detail: 'Steady instrumental beats at an easy tempo so you can read, take notes and memorize without lyrics pulling your attention.',
        },
        {
          icon: 'timer',
          title: '25 and 50 minute focus timer',
          detail: 'Built-in Pomodoro timer with a soft chime at the end of each block while the radio keeps playing in the background.',
        },
        {
          icon: 'cup',
          title: 'Rain, café or fire to cover the noise',
          detail: 'Layer real field recordings or warm brown noise over the music to mask chatter in libraries, dorms or shared rooms.',
        },
      ],
    },
    beats: {
      title: 'Coding music: lofi beats with no vocals | sudo.fm',
      description:
        'Music for coding and working with some rhythm: light boom bap, instrumental hip hop and lofi grooves. No vocals, no ads and no account to create.',
      imageAlt: 'Night shift in a server aisle, in pixel art',
      heading: 'Lofi for coding',
      lead: 'Beats with a bit more rhythm for closing tasks, reviewing code or spending the afternoon between tests. No vocals, and nothing you need to touch.',
      features: [
        {
          icon: 'pads',
          title: 'Boom bap and instrumental hip hop',
          detail: 'Crisp lofi grooves and subtle percussion that keep momentum up during long coding, debugging and refactoring sessions.',
        },
        {
          icon: 'keyboard',
          title: 'Everything from the keyboard',
          detail: 'Pause with Space, skip tracks with arrow keys, adjust volume or switch scenes without leaving your editor workflow.',
        },
        {
          icon: 'tab',
          title: 'In a tab, nothing to install',
          detail: 'Runs directly in your browser with no sign-up, no tracking cookies and no mid-session ads breaking your flow state.',
        },
      ],
    },
    rain: {
      title: 'Lofi with rain sounds to relax and focus | sudo.fm',
      description:
        'Lofi with the sound of rain: soft piano and slow rhythms for a gray afternoon. Choose how hard it rains, add a storm or a fire, and listen free with no ads.',
      imageAlt: 'A café reflected on the wet street, in pixel art',
      heading: 'Lofi with rain',
      lead: 'Soft piano and slow rhythms for a gray afternoon. The rain is up to you: from a few drops to a storm with thunder.',
      features: [
        {
          icon: 'keys',
          title: 'Slow, nostalgic piano',
          detail: 'Mellow chords and rainy-day textures picked to blend naturally with steady rainfall without competing for the same frequencies.',
        },
        {
          icon: 'storm',
          title: 'From a few drops to a storm',
          detail: 'Dial in light rain, distant thunder, fireplace crackle or a late train independently until the mix feels right.',
        },
        {
          icon: 'microphone',
          title: 'Real rain, not generated',
          detail: 'Seamless loops crafted from authentic stereo field recordings rather than harsh synthesized white noise.',
        },
      ],
    },
    night: {
      title: 'Late night lofi: jazz hop and Rhodes | sudo.fm',
      description:
        'Late night lofi for working late or winding down: jazz hop, Rhodes pianos and soft drums. Free instrumental radio with no vocals and no ads.',
      imageAlt: 'A rooftop above a neon city where the traffic flies, in pixel art',
      heading: 'Late night lofi',
      lead: 'Jazz hop and Rhodes pianos for when the house has gone quiet, whether you still have work to do or just want to slow down.',
      features: [
        {
          icon: 'keys',
          title: 'Jazz hop and warm Rhodes',
          detail: 'Low-lit chords, brushed drums and electric piano lines curated for midnight work or unwinding after a long day.',
        },
        {
          icon: 'moon',
          title: 'A dark screen with no controls',
          detail: 'Interface controls fade away after a few seconds of stillness, leaving only the pixel art scene and optional CRT glow.',
        },
        {
          icon: 'vinyl',
          title: 'With vinyl crackle',
          detail: 'Add subtle analog warmth, dust crackle and gentle 33⅓ RPM pitch drift with a single key press.',
        },
      ],
    },
    ambient: {
      title: 'Ambient lofi & soft piano for deep focus | sudo.fm',
      description:
        'Ambient lofi and soft piano for reading, writing and deep focus. Slow instrumental textures with no vocals, no ads and no sign-up.',
      imageAlt: 'Someone waters the plants in an old greenhouse in the morning, in pixel art',
      heading: 'Ambient piano lofi',
      lead: 'Soft piano and slow ambient textures with almost no drums, made for reading, writing or thinking without hurry.',
      features: [
        {
          icon: 'keys',
          title: 'Soft piano and airy pads',
          detail: 'Minimal, drum-free instrumental pieces that leave space to think while writing, reading or sketching ideas.',
        },
        {
          icon: 'cup',
          title: 'Pair with rain or brown noise',
          detail: 'Combine gentle piano loops with rain, crackling fire or deep brown noise for a calm acoustic backdrop.',
        },
        {
          icon: 'tab',
          title: 'Zero vocals, zero ads',
          detail: 'Continuous free streaming with smooth crossfades between tracks and offline caching for your favorite songs.',
        },
      ],
    },
  },
  songs: {
    title: 'All the songs and artists on the radio | sudo.fm',
    description:
      'Every lofi song on sudo.fm with its artist, its length and its license. Pick one and start listening to the radio from there, free and with no ads.',
    imageAlt: 'A record store in pixel art',
    heading: 'All the songs',
  },
  labels: {
    wholeRadio: 'The whole radio',
    listenToRadio: 'Listen to the radio',
    listenToChannel: 'Listen to this channel',
    songsLead: (count) => `The ${count} songs that play on the radio, with who made them and their license. Pick one to start from it.`,
    songsLicensed: (count) => `${count} ${count === 1 ? 'song' : 'songs'} licensed under `,
    moreMusicAt: '. More music at ',
    ownSongs: 'Our own',
    editsNote: 'On some songs the volume was leveled or the silence at the end was trimmed.',
    someSongs: 'Some songs from this channel',
    channelSongs: (count) => `There are ${count} in this channel. Pick one to start from it, or see `,
    fullList: 'the full list',
  },
}
