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
      sections: [
        {
          title: 'How it sounds',
          text: 'Warm chillhop, soft pianos and drums that never ask for attention. Everything is instrumental, because lyrics compete with what you are reading. Songs fade into each other, and none comes back until most of the channel has played.',
        },
        {
          title: 'A timer for the session',
          text: 'The radio has 25 and 50 minute blocks and 5 minute breaks. A soft bell tells you when the time is up and the music keeps playing, so you never lose the thread.',
        },
        {
          title: 'If it is noisy around you',
          text: 'Open the sound effects and mix rain, a café or a fire with the music. Each sound has its own volume.',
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
      sections: [
        {
          title: 'How it sounds',
          text: 'Light boom bap, instrumental hip hop and a little bossa. It has more of a pulse than the channel for studying, but it still stays behind what you are doing.',
        },
        {
          title: 'Hands on the keyboard',
          text: 'Space pauses, the left and right arrows change the song, and up and down move the volume. S changes the scene and M mutes everything.',
        },
        {
          title: 'A tab that stays out of the way',
          text: 'The radio lives in a browser tab. There is nothing to install, no account and no ads to skip, and it also answers to the media keys on your keyboard.',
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
      sections: [
        {
          title: 'How it sounds',
          text: 'Piano, nostalgic chords and cozy textures. It is music with gaps in it, which leaves room for the sound of the rain.',
        },
        {
          title: 'You decide how hard it rains',
          text: 'In the sound effects, rain and storm have their own volume, and you can add the café, the fire, the train or the vinyl on top. The more you turn up the rain, the harder it rains in the scene too.',
        },
        {
          title: 'Recorded, not generated',
          text: 'The rain and the storm are real recordings with open licenses, prepared to loop without a noticeable cut.',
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
      sections: [
        {
          title: 'How it sounds',
          text: 'Jazz chords, warm Rhodes and soft drums. It sounds like the end of the day, when nothing needs to push you anymore.',
        },
        {
          title: 'Easy on the eyes',
          text: 'The screen is mostly dark, and the controls hide on their own while the music plays. What is left is the scene: a city, a half-empty subway or a library late at night.',
        },
        {
          title: 'With vinyl crackle',
          text: 'The vinyl effect adds a soft crackle to the music. Together with the fire or the train, it works very well for reading before bed.',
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
