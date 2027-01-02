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
        {
          icon: 'keys',
          title: 'Piano suave y chillhop, sin voces',
          detail: 'Ritmos instrumentales estables para leer, tomar apuntes y memorizar sin letras que rompan la concentración.',
        },
        {
          icon: 'timer',
          title: 'Temporizador de 25 y 50 minutos',
          detail: 'Temporizador Pomodoro integrado con una campana suave al acabar cada bloque mientras la radio sigue sonando.',
        },
        {
          icon: 'cup',
          title: 'Lluvia, café u hoguera para tapar el ruido',
          detail: 'Añade grabaciones reales de ambiente o ruido marrón sobre la música para aislarte en bibliotecas o pisos compartidos.',
        },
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
        {
          icon: 'pads',
          title: 'Boom bap y hip hop instrumental',
          detail: 'Groove lo-fi y percusión ligera que mantienen el ritmo en sesiones largas de código, depuración y revisión de PRs.',
        },
        {
          icon: 'keyboard',
          title: 'Todo desde el teclado',
          detail: 'Pausa con espacio, cambia de pista con las flechas, ajusta el volumen o alterna escenas sin soltar el teclado.',
        },
        {
          icon: 'tab',
          title: 'En una pestaña, sin instalar nada',
          detail: 'Funciona directo en el navegador sin cuentas, sin rastreadores y sin anuncios en mitad de una tarea.',
        },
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
        {
          icon: 'keys',
          title: 'Piano lento y nostálgico',
          detail: 'Acordes suaves y atmósferas de día gris elegidos para encajar con la lluvia sin saturar el oído.',
        },
        {
          icon: 'storm',
          title: 'De cuatro gotas a una tormenta',
          detail: 'Regula por separado la intensidad de la lluvia, los truenos, la chimenea o el tren nocturno hasta dar con tu mezcla.',
        },
        {
          icon: 'microphone',
          title: 'Lluvia de verdad, no generada',
          detail: 'Bucles sin cortes creados a partir de grabaciones estéreo reales en lugar de ruido blanco sintético.',
        },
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
        {
          icon: 'keys',
          title: 'Jazz hop y Rhodes cálidos',
          detail: 'Armonías nocturnas, baterías suaves y piano eléctrico pensados para trabajar de madrugada o desconectar al final del día.',
        },
        {
          icon: 'moon',
          title: 'Pantalla oscura y sin controles',
          detail: 'Los controles se ocultan solos tras unos segundos de quietud para dejar solo la escena pixel art y el brillo CRT opcional.',
        },
        {
          icon: 'vinyl',
          title: 'Con ruido de vinilo',
          detail: 'Activa calidez analógica, crepitación sutil y ligera deriva de plato de 33⅓ RPM con una sola tecla.',
        },
      ],
    },
    ambient: {
      title: 'Lo-fi ambient y piano suave para concentrarse | sudo.fm',
      description:
        'Lo-fi ambient y piano suave para leer, escribir y concentrarte sin distracciones. Música instrumental lenta, sin voces ni anuncios.',
      imageAlt: 'Alguien riega las plantas en un invernadero antiguo por la mañana, en pixel art',
      heading: 'Lo-fi ambient y piano',
      lead: 'Piano suave y texturas ambient casi sin batería, pensadas para leer, escribir o pensar sin prisas.',
      features: [
        {
          icon: 'keys',
          title: 'Piano suave y atmósferas lentas',
          detail: 'Piezas instrumentales minimalistas casi sin percusión que dejan espacio mental para leer, escribir o pensar con calma.',
        },
        {
          icon: 'cup',
          title: 'Combina con lluvia o ruido marrón',
          detail: 'Mezcla el piano ambient con lluvia, hoguera o ruido marrón profundo para crear un fondo acústico constante.',
        },
        {
          icon: 'tab',
          title: 'Sin voces y sin anuncios',
          detail: 'Reproducción continua y gratuita con transiciones suaves entre temas y caché sin conexión para tus favoritas.',
        },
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
