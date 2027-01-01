/** Text of the pages in Spanish. Only the build reads it, through `pages.ts`. */
import type { PageTexts } from './pages.ts'

export const PAGES_ES: PageTexts = {
  home: {
    title: 'Radio lo-fi para estudiar y trabajar, sin anuncios | sudo.fm',
    description:
      'Radio lo-fi gratis para estudiar, programar y concentrarte. Música instrumental sin voces ni anuncios, escenas pixel art y sonidos de lluvia, café u hoguera.',
    imageAlt: 'Escena pixel art de sudo.fm, radio lo-fi para estudiar y trabajar',
  },
  channels: {
    study: {
      title: 'Música lo-fi para estudiar y concentrarse | sudo.fm',
      description:
        'Lo-fi para estudiar: chillhop tranquilo e instrumental, sin letras ni anuncios que te corten. Gratis, sin registro y con temporizador de 25 y 50 minutos.',
      imageAlt: 'Alguien lee de madrugada en una biblioteca enorme, en pixel art',
      heading: 'Lo-fi para estudiar',
      lead: 'Música tranquila y sin letra para leer, hacer trabajos o preparar un examen. Le das a escuchar y suena sola las horas que necesites.',
      features: [
        { icon: 'keys', title: 'Piano suave y chillhop, sin voces' },
        { icon: 'timer', title: 'Temporizador de 25 y 50 minutos' },
        { icon: 'cup', title: 'Lluvia, café u hoguera para tapar el ruido' },
      ],
    },
    beats: {
      title: 'Música para programar: beats lo-fi sin voces | sudo.fm',
      description:
        'Música para programar y trabajar con ritmo: boom bap ligero, hip hop instrumental y groove lo-fi. Sin voces, sin anuncios y sin crear una cuenta.',
      imageAlt: 'Turno de noche en un pasillo de servidores, en pixel art',
      heading: 'Lo-fi para programar',
      lead: 'Beats con un poco más de ritmo para cerrar tareas, revisar código o pasar la tarde entre tests. Sin voces y sin nada que tengas que tocar.',
      features: [
        { icon: 'pads', title: 'Boom bap y hip hop instrumental' },
        { icon: 'keyboard', title: 'Todo desde el teclado' },
        { icon: 'tab', title: 'En una pestaña, sin instalar nada' },
      ],
    },
    rain: {
      title: 'Lo-fi con lluvia para relajarse y concentrarse | sudo.fm',
      description:
        'Lo-fi con sonido de lluvia: piano suave y ritmos lentos para una tarde gris. Elige cuánto llueve, añade tormenta u hoguera y escucha gratis y sin anuncios.',
      imageAlt: 'Cafetería reflejada en la calle mojada, en pixel art',
      heading: 'Lo-fi con lluvia',
      lead: 'Piano suave y ritmos lentos para una tarde gris. La lluvia la pones tú: desde cuatro gotas hasta una tormenta con truenos.',
      features: [
        { icon: 'keys', title: 'Piano lento y nostálgico' },
        { icon: 'storm', title: 'De cuatro gotas a una tormenta' },
        { icon: 'microphone', title: 'Lluvia de verdad, no generada' },
      ],
    },
    night: {
      title: 'Lo-fi de noche: jazz hop y Rhodes para trasnochar | sudo.fm',
      description:
        'Lo-fi nocturno para trabajar tarde o bajar el ritmo: jazz hop, pianos Rhodes y baterías suaves. Radio instrumental gratis, sin voces y sin anuncios.',
      imageAlt: 'Una azotea sobre una ciudad de neón donde el tráfico vuela, en pixel art',
      heading: 'Lo-fi de noche',
      lead: 'Jazz hop y pianos Rhodes para cuando la casa ya está en silencio, tanto si te queda trabajo como si solo quieres bajar el ritmo.',
      features: [
        { icon: 'keys', title: 'Jazz hop y Rhodes cálidos' },
        { icon: 'moon', title: 'Pantalla oscura y sin controles' },
        { icon: 'vinyl', title: 'Con ruido de vinilo' },
      ],
    },
  },
  songs: {
    title: 'Canciones y artistas que suenan en la radio | sudo.fm',
    description:
      'Todas las canciones lo-fi de sudo.fm con su artista, su duración y su licencia. Elige una y empieza a escuchar la radio desde ahí, gratis y sin anuncios.',
    imageAlt: 'Tienda de discos en pixel art',
    heading: 'Todas las canciones',
  },
  labels: {
    wholeRadio: 'Toda la radio',
    listenToRadio: 'Escuchar la radio',
    listenToChannel: 'Escuchar este canal',
    songsLead: (count) => `Las ${count} canciones que suenan en la radio, con quién las hizo y su licencia. Toca una para empezar por ella.`,
    songsLicensed: (count) => `${count} ${count === 1 ? 'canción' : 'canciones'} con licencia `,
    moreMusicAt: '. Más música en ',
    ownSongs: 'De la casa',
    editsNote: 'En algunas canciones se ha igualado el volumen o recortado el silencio final.',
    someSongs: 'Algunas canciones del canal',
    channelSongs: (count) => `Hay ${count} en este canal. Toca una para empezar por ella, o mira `,
    fullList: 'la lista completa',
  },
}
