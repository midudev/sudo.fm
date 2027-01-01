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
        { icon: 'keys', title: 'Soft piano and chillhop, no vocals' },
        { icon: 'timer', title: '25 and 50 minute focus timer' },
        { icon: 'cup', title: 'Rain, café or fire to cover the noise' },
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
        { icon: 'pads', title: 'Boom bap and instrumental hip hop' },
        { icon: 'keyboard', title: 'Everything from the keyboard' },
        { icon: 'tab', title: 'In a tab, nothing to install' },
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
        { icon: 'keys', title: 'Slow, nostalgic piano' },
        { icon: 'storm', title: 'From a few drops to a storm' },
        { icon: 'microphone', title: 'Real rain, not generated' },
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
        { icon: 'keys', title: 'Jazz hop and warm Rhodes' },
        { icon: 'moon', title: 'A dark screen with no controls' },
        { icon: 'vinyl', title: 'With vinyl crackle' },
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
