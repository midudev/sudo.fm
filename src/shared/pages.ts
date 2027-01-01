/**
 * What search engines and link previews read, and the text of every page.
 * Pictures: `public/og/<slug>.png` for previews and `public/covers/<slug>.webp`.
 * Never import it from the client bundle.
 */
import { CATALOG_PATH } from './site.ts'
import type { PublicTrack } from './types.ts'
import type { VibeId } from './vibes.ts'

export interface PageMeta {
  /** Path of the page, without trailing slash except for the home. */
  path: string
  title: string
  description: string
  /** File in `public/og/`, 1200×630. */
  image: string
  imageAlt: string
}

export interface ChannelPage extends PageMeta {
  vibe: VibeId
  heading: string
  lead: string
  sections: readonly { title: string; text: string }[]
}

/** A page that is only HTML. */
export interface StaticPage {
  /** Path without extension: `/lofi-de-noche`, `/404`. */
  path: string
  head: string
  /** The biggest thing on the first screen, to ask for it before anything else. */
  cover: string
  body: string
}

/** What the build needs from `src/client/pages/render.tsx`. */
export interface PageRenderer {
  renderHomeShell: (trackCount: number) => string
  renderPages: (tracks: readonly PublicTrack[]) => StaticPage[]
}

export const HOME: PageMeta = {
  path: '/',
  title: 'Radio lo-fi para estudiar y trabajar, sin anuncios | sudo.fm',
  description:
    'Radio lo-fi gratis para estudiar, programar y concentrarte. Música instrumental sin voces ni anuncios, escenas pixel art y sonidos de lluvia, café u hoguera.',
  image: '/og/home.png',
  imageAlt: 'Escena pixel art de sudo.fm, radio lo-fi para estudiar y trabajar',
}

export const CHANNEL_PAGES: readonly ChannelPage[] = [
  {
    path: '/lofi-para-estudiar',
    vibe: 'study',
    title: 'Música lo-fi para estudiar y concentrarse | sudo.fm',
    description:
      'Lo-fi para estudiar: chillhop tranquilo e instrumental, sin letras ni anuncios que te corten. Gratis, sin registro y con temporizador de 25 y 50 minutos.',
    image: '/og/lofi-para-estudiar.png',
    imageAlt: 'Alguien lee de madrugada en una biblioteca enorme, en pixel art',
    heading: 'Lo-fi para estudiar',
    lead: 'Música tranquila y sin letra para leer, hacer trabajos o preparar un examen. Le das a escuchar y suena sola las horas que necesites.',
    sections: [
      {
        title: 'Cómo suena',
        text: 'Chillhop cálido, pianos suaves y baterías que no piden atención. Todo es instrumental, porque una letra compite con lo que estás leyendo. Las canciones se funden unas con otras y ninguna vuelve hasta que ha sonado la mayor parte del canal.',
      },
      {
        title: 'Un temporizador para la sesión',
        text: 'En la radio tienes bloques de 25 y 50 minutos y descansos de 5. Una campana suave te avisa al terminar y la música sigue, así que no pierdes el hilo.',
      },
      {
        title: 'Si hay ruido alrededor',
        text: 'Abre los efectos de sonido y mezcla lluvia, una cafetería o una hoguera con la música. Cada sonido tiene su propio volumen.',
      },
    ],
  },
  {
    path: '/lofi-para-programar',
    vibe: 'beats',
    title: 'Música para programar: beats lo-fi sin voces | sudo.fm',
    description:
      'Música para programar y trabajar con ritmo: boom bap ligero, hip hop instrumental y groove lo-fi. Sin voces, sin anuncios y sin crear una cuenta.',
    image: '/og/lofi-para-programar.png',
    imageAlt: 'Turno de noche en un pasillo de servidores, en pixel art',
    heading: 'Lo-fi para programar',
    lead: 'Beats con un poco más de ritmo para cerrar tareas, revisar código o pasar la tarde entre tests. Sin voces y sin nada que tengas que tocar.',
    sections: [
      {
        title: 'Cómo suena',
        text: 'Boom bap ligero, hip hop instrumental y algo de bossa. Tiene más pulso que el canal para estudiar, pero sigue quedándose detrás de lo que haces.',
      },
      {
        title: 'Sin soltar el teclado',
        text: 'Espacio pausa, las flechas a los lados cambian de canción y arriba y abajo mueven el volumen. Con la S cambias de escena y con la M silencias todo.',
      },
      {
        title: 'Una pestaña que no estorba',
        text: 'La radio vive en una pestaña del navegador. No hay que instalar nada, ni iniciar sesión, ni saltar anuncios, y también responde a las teclas multimedia de tu teclado.',
      },
    ],
  },
  {
    path: '/lofi-con-lluvia',
    vibe: 'rain',
    title: 'Lo-fi con lluvia para relajarse y concentrarse | sudo.fm',
    description:
      'Lo-fi con sonido de lluvia: piano suave y ritmos lentos para una tarde gris. Elige cuánto llueve, añade tormenta u hoguera y escucha gratis y sin anuncios.',
    image: '/og/lofi-con-lluvia.png',
    imageAlt: 'Cafetería reflejada en la calle mojada, en pixel art',
    heading: 'Lo-fi con lluvia',
    lead: 'Piano suave y ritmos lentos para una tarde gris. La lluvia la pones tú: desde cuatro gotas hasta una tormenta con truenos.',
    sections: [
      {
        title: 'Cómo suena',
        text: 'Piano, acordes nostálgicos y texturas acogedoras. Es música con huecos, que deja sitio al sonido de la lluvia.',
      },
      {
        title: 'Tú decides cuánto llueve',
        text: 'En los efectos de sonido, la lluvia y la tormenta tienen su propio volumen y se pueden sumar al café, a la hoguera, al tren o al vinilo. Cuanto más subes la lluvia, más llueve también en la escena.',
      },
      {
        title: 'Sonido grabado, no generado',
        text: 'La lluvia y la tormenta son grabaciones reales con licencia libre, preparadas para que se repitan sin que se note el corte.',
      },
    ],
  },
  {
    path: '/lofi-de-noche',
    vibe: 'night',
    title: 'Lo-fi de noche: jazz hop y Rhodes para trasnochar | sudo.fm',
    description:
      'Lo-fi nocturno para trabajar tarde o bajar el ritmo: jazz hop, pianos Rhodes y baterías suaves. Radio instrumental gratis, sin voces y sin anuncios.',
    image: '/og/lofi-de-noche.png',
    imageAlt: 'Una azotea sobre una ciudad de neón donde el tráfico vuela, en pixel art',
    heading: 'Lo-fi de noche',
    lead: 'Jazz hop y pianos Rhodes para cuando la casa ya está en silencio, tanto si te queda trabajo como si solo quieres bajar el ritmo.',
    sections: [
      {
        title: 'Cómo suena',
        text: 'Acordes de jazz, Rhodes cálidos y baterías suaves. Suena a última hora del día, cuando ya no hace falta que nada empuje.',
      },
      {
        title: 'Con poca luz',
        text: 'La pantalla es casi toda oscura y los controles se esconden solos mientras suena la música. Queda la escena: una ciudad, un metro medio vacío o una biblioteca de madrugada.',
      },
      {
        title: 'Con ruido de vinilo',
        text: 'El efecto de vinilo añade un crepitar suave a la música. Junto a la hoguera o al tren funciona muy bien para leer antes de dormir.',
      },
    ],
  },
]

export const CATALOG_PAGE: PageMeta & { heading: string } = {
  path: CATALOG_PATH,
  title: 'Canciones y artistas que suenan en la radio | sudo.fm',
  description:
    'Todas las canciones lo-fi de sudo.fm con su artista, su duración y su licencia. Elige una y empieza a escuchar la radio desde ahí, gratis y sin anuncios.',
  image: '/og/canciones.png',
  imageAlt: 'Tienda de discos en pixel art',
  heading: 'Todas las canciones',
}

export const NOT_FOUND_PAGE = {
  title: 'Página no encontrada | sudo.fm',
  heading: 'Aquí no suena nada',
}

/** Pages that search engines should index, in the order they are linked. */
export const INDEXED_PAGES: readonly PageMeta[] = [HOME, ...CHANNEL_PAGES, CATALOG_PAGE]
