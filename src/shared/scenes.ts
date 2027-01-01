/**
 * Pixel-art scenarios: names, sounds and weather of each one. Which one comes
 * up on a visit is decided in sceneBag.ts.
 */
import type { AmbienceKey } from './ambience.ts'
import type { Localized } from './i18n.ts'

export type SceneId =
  | 'study'
  | 'kitten'
  | 'cafe'
  | 'cowork'
  | 'storm'
  | 'cabin'
  | 'train'
  | 'terrace'
  | 'desk'
  | 'hearth'
  | 'campfire'
  | 'beach'
  | 'sakura'
  | 'aurora'
  | 'ocean'
  | 'balloons'
  | 'moon'
  | 'desert'
  | 'ramen'
  | 'onsen'
  | 'road'
  | 'metro'
  | 'library'
  | 'ship'
  | 'airport'
  | 'office'
  | 'booth'
  | 'aquarium'
  | 'neon'
  | 'jungle'
  | 'servers'
  | 'arcade'
  | 'records'
  | 'cinema'
  | 'greenhouse'
  | 'observatory'
  | 'bakery'
  | 'clocks'
  | 'wizard'
  | 'classroom'
  | 'venice'
  | 'tulips'
  | 'lisbon'
  | 'sailboat'
  | 'savanna'
  | 'penguins'

export interface SceneDefinition {
  id: SceneId
  label: Localized
  /** Describes the picture to whoever cannot see it. */
  subtitle: Localized
  /** Recommended ambient sound mix when the user clicks "Ambiente de la escena". */
  ambiencePreset: Partial<Record<AmbienceKey, number>>
  /** How often it rains when this scene shows up. Without it, the scene has its own weather. */
  rainChance?: number
}

export const SCENES: readonly SceneDefinition[] = [
  {
    id: 'study',
    label: { en: 'Study', es: 'Estudio' },
    subtitle: {
      en: 'Someone studies at night while the city sleeps',
      es: 'Alguien estudia de noche mientras la ciudad duerme',
    },
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.45,
  },
  {
    id: 'kitten',
    label: { en: 'Kitten', es: 'Gatito' },
    subtitle: {
      en: 'A cat on a rooftop looking at the moon',
      es: 'Un gato en el tejado mirando la luna',
    },
    ambiencePreset: { fire: 0.35, vinyl: 0.4 },
    rainChance: 0.3,
  },
  {
    id: 'cafe',
    label: { en: 'Café', es: 'Café' },
    subtitle: {
      en: 'A café reflected on the wet street',
      es: 'Cafetería reflejada en la calle mojada',
    },
    ambiencePreset: { cafe: 0.5 },
    rainChance: 0.6,
  },
  {
    id: 'cowork',
    label: { en: 'Coworking', es: 'Coworking' },
    subtitle: {
      en: 'People working at the long table of a café at sunset',
      es: 'Gente trabajando en la mesa larga de una cafetería al atardecer',
    },
    ambiencePreset: { cafe: 0.5, vinyl: 0.35 },
    rainChance: 0.4,
  },
  {
    id: 'storm',
    label: { en: 'Storm', es: 'Tormenta' },
    subtitle: {
      en: 'A lighthouse in the middle of a storm',
      es: 'Un faro en mitad de la tormenta',
    },
    ambiencePreset: { storm: 0.55 },
  },
  {
    id: 'cabin',
    label: { en: 'Cabin', es: 'Cabaña' },
    subtitle: {
      en: 'A cabin with a smoking chimney in a snowy clearing',
      es: 'Cabaña humeante en un claro nevado',
    },
    ambiencePreset: { fire: 0.55 },
  },
  {
    id: 'train',
    label: { en: 'Train', es: 'Tren' },
    subtitle: {
      en: 'A train crossing a viaduct at dawn',
      es: 'Tren cruzando un viaducto al amanecer',
    },
    ambiencePreset: { train: 0.25 },
    rainChance: 0.35,
  },
  {
    id: 'terrace',
    label: { en: 'Rooftop', es: 'Azotea' },
    subtitle: {
      en: 'A rooftop at sunset with string lights',
      es: 'Azotea al atardecer con guirnaldas de luz',
    },
    ambiencePreset: { vinyl: 0.4, cafe: 0.25 },
    rainChance: 0.3,
  },
  {
    id: 'desk',
    label: { en: 'Desk', es: 'Escritorio' },
    subtitle: {
      en: 'A girl writes with her headphones on while the cat sleeps by the window',
      es: 'Una chica escribe con los cascos puestos y el gato duerme en la ventana',
    },
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.45,
  },
  {
    id: 'hearth',
    label: { en: 'Fireplace', es: 'Chimenea' },
    subtitle: {
      en: 'A beagle sleeps in front of the fireplace',
      es: 'Un beagle duerme frente a la chimenea',
    },
    ambiencePreset: { fire: 0.6 },
    rainChance: 0.35,
  },
  {
    id: 'campfire',
    label: { en: 'Campsite', es: 'Campamento' },
    subtitle: {
      en: 'A cat sleeps by the campfire, under the stars',
      es: 'Un gato duerme junto a la hoguera, bajo las estrellas',
    },
    ambiencePreset: { fire: 0.55 },
  },
  {
    id: 'beach',
    label: { en: 'Beach', es: 'Playa' },
    subtitle: {
      en: 'The moon over the sea between palm trees',
      es: 'La luna sobre el mar entre palmeras',
    },
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'sakura',
    label: { en: 'Sakura', es: 'Cerezos' },
    subtitle: {
      en: 'A torii gate in the water while cherry petals fall',
      es: 'Un torii en el agua mientras caen pétalos de cerezo',
    },
    ambiencePreset: { vinyl: 0.4 },
    rainChance: 0.25,
  },
  {
    id: 'aurora',
    label: { en: 'Aurora', es: 'Aurora' },
    subtitle: {
      en: 'Northern lights over a frozen lake',
      es: 'Aurora boreal sobre un lago helado',
    },
    ambiencePreset: { fire: 0.3, vinyl: 0.3 },
  },
  {
    id: 'ocean',
    label: { en: 'Ocean', es: 'Océano' },
    subtitle: {
      en: 'A whale glides slowly underwater',
      es: 'Una ballena cruza despacio bajo el agua',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'balloons',
    label: { en: 'Balloons', es: 'Globos' },
    subtitle: {
      en: 'Hot air balloons over a valley at sunrise',
      es: 'Globos aerostáticos sobre un valle al amanecer',
    },
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'moon',
    label: { en: 'Moon', es: 'Luna' },
    subtitle: {
      en: 'The Earth seen from the surface of the Moon',
      es: 'La Tierra vista desde la superficie lunar',
    },
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'desert',
    label: { en: 'Desert', es: 'Desierto' },
    subtitle: {
      en: 'A van parked under the Milky Way',
      es: 'Una furgoneta aparcada bajo la Vía Láctea',
    },
    ambiencePreset: { fire: 0.4, vinyl: 0.3 },
  },
  {
    id: 'ramen',
    label: { en: 'Ramen', es: 'Ramen' },
    subtitle: {
      en: 'A ramen stand on a rainy night',
      es: 'Un puesto de ramen en una noche de lluvia',
    },
    ambiencePreset: { cafe: 0.35 },
    rainChance: 0.5,
  },
  {
    id: 'onsen',
    label: { en: 'Hot spring', es: 'Termas' },
    subtitle: {
      en: 'Capybaras soaking in a hot spring while it snows',
      es: 'Capibaras en remojo en unas aguas termales mientras nieva',
    },
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'road',
    label: { en: 'Highway', es: 'Autopista' },
    subtitle: {
      en: 'A car driving into a neon sunset that never ends',
      es: 'Un coche hacia un atardecer de neón que no se acaba',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'metro',
    label: { en: 'Subway', es: 'Metro' },
    subtitle: {
      en: 'The last subway home, with half the car asleep',
      es: 'El último metro a casa, con medio vagón dormido',
    },
    ambiencePreset: { train: 0.45, vinyl: 0.3 },
    rainChance: 0.4,
  },
  {
    id: 'library',
    label: { en: 'Library', es: 'Biblioteca' },
    subtitle: {
      en: 'Someone reads late at night in a huge library',
      es: 'Alguien lee de madrugada en una biblioteca enorme',
    },
    ambiencePreset: { fire: 0.25, vinyl: 0.35 },
    rainChance: 0.4,
  },
  {
    id: 'ship',
    label: { en: 'Spaceship', es: 'Nave' },
    subtitle: {
      en: 'A crew member and her robot in front of a ringed planet',
      es: 'Una tripulante y su robot frente a un planeta con anillos',
    },
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'airport',
    label: { en: 'Airport', es: 'Aeropuerto' },
    subtitle: {
      en: 'One last email at the boarding gate at sunset',
      es: 'Un último correo en la puerta de embarque al atardecer',
    },
    ambiencePreset: { cafe: 0.3, vinyl: 0.35 },
    rainChance: 0.3,
  },
  {
    id: 'office',
    label: { en: 'Office', es: 'Oficina' },
    subtitle: {
      en: 'A product team at work with the city at their feet',
      es: 'Un equipo de producto trabajando con la ciudad a sus pies',
    },
    ambiencePreset: { cafe: 0.25, vinyl: 0.35 },
    rainChance: 0.3,
  },
  {
    id: 'booth',
    label: { en: 'Radio', es: 'Radio' },
    subtitle: {
      en: 'Two hosts on air in the booth, late at night',
      es: 'Dos locutores en directo en la cabina, de madrugada',
    },
    ambiencePreset: { vinyl: 0.5 },
    rainChance: 0.4,
  },
  {
    id: 'aquarium',
    label: { en: 'Aquarium', es: 'Acuario' },
    subtitle: {
      en: 'Jellyfish and a manta ray behind the biggest glass in the city',
      es: 'Medusas y una manta raya tras el cristal más grande de la ciudad',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'neon',
    label: { en: 'Neon', es: 'Neón' },
    subtitle: {
      en: 'A rooftop above a city where the traffic flies',
      es: 'Una azotea sobre una ciudad donde el tráfico vuela',
    },
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.55,
  },
  {
    id: 'jungle',
    label: { en: 'Jungle', es: 'Selva' },
    subtitle: {
      en: 'A forgotten temple next to a waterfall',
      es: 'Un templo olvidado junto a una cascada',
    },
    ambiencePreset: { vinyl: 0.35 },
    rainChance: 0.35,
  },
  {
    id: 'servers',
    label: { en: 'Data center', es: 'Centro de datos' },
    subtitle: {
      en: 'Night shift in a server aisle',
      es: 'Turno de noche en un pasillo de servidores',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'arcade',
    label: { en: 'Arcade', es: 'Recreativos' },
    subtitle: {
      en: 'Someone plays in an arcade full of neon lights',
      es: 'Alguien juega en un salón de máquinas lleno de neones',
    },
    ambiencePreset: { vinyl: 0.4, cafe: 0.2 },
  },
  {
    id: 'records',
    label: { en: 'Records', es: 'Vinilos' },
    subtitle: {
      en: 'An afternoon digging through crates at the record store',
      es: 'Una tarde rebuscando entre cajas en la tienda de discos',
    },
    ambiencePreset: { vinyl: 0.55 },
    rainChance: 0.35,
  },
  {
    id: 'cinema',
    label: { en: 'Cinema', es: 'Cine' },
    subtitle: {
      en: 'The last showing of the day, seen from the back rows',
      es: 'La última sesión del día, vista desde las últimas filas',
    },
    ambiencePreset: { vinyl: 0.35 },
  },
  {
    id: 'greenhouse',
    label: { en: 'Greenhouse', es: 'Invernadero' },
    subtitle: {
      en: 'Someone waters the plants in an old greenhouse in the morning',
      es: 'Alguien riega las plantas en un invernadero antiguo por la mañana',
    },
    ambiencePreset: { vinyl: 0.35 },
    rainChance: 0.5,
  },
  {
    id: 'observatory',
    label: { en: 'Observatory', es: 'Observatorio' },
    subtitle: {
      en: 'An astronomer watches the stars with the dome open',
      es: 'Una astrónoma mira las estrellas con la cúpula abierta',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'bakery',
    label: { en: 'Bakery', es: 'Panadería' },
    subtitle: {
      en: 'The first loaves come out of the oven before dawn',
      es: 'Los primeros panes salen del horno antes de que amanezca',
    },
    ambiencePreset: { fire: 0.5 },
    rainChance: 0.35,
  },
  {
    id: 'clocks',
    label: { en: 'Clockmaker', es: 'Relojería' },
    subtitle: {
      en: 'A clockmaker fixes a clock surrounded by pendulums',
      es: 'Un relojero arregla un reloj rodeado de péndulos',
    },
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'wizard',
    label: { en: 'Wizard tower', es: 'Torre del mago' },
    subtitle: {
      en: 'A wizard stirs his cauldron while the owl keeps watch',
      es: 'Un mago remueve su caldero mientras el búho vigila',
    },
    ambiencePreset: { fire: 0.45, vinyl: 0.3 },
  },
  {
    id: 'classroom',
    label: { en: 'Classroom', es: 'Aula' },
    subtitle: {
      en: 'Someone stays in class reading when everyone else has left',
      es: 'Alguien se queda leyendo en clase cuando ya se han ido todos',
    },
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.3,
  },
  {
    id: 'venice',
    label: { en: 'Venice', es: 'Venecia' },
    subtitle: {
      en: 'A gondola crosses the canal at dusk',
      es: 'Una góndola cruza el canal al anochecer',
    },
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.35,
  },
  {
    id: 'tulips',
    label: { en: 'Windmills', es: 'Molinos' },
    subtitle: {
      en: 'Someone cycles past tulips and windmills',
      es: 'Alguien pasa en bici entre tulipanes y molinos',
    },
    ambiencePreset: { vinyl: 0.4 },
    rainChance: 0.2,
  },
  {
    id: 'lisbon',
    label: { en: 'Tram', es: 'Tranvía' },
    subtitle: {
      en: 'Tram 28 heads down to the river between tiled walls',
      es: 'El tranvía 28 baja hacia el río entre azulejos',
    },
    ambiencePreset: { vinyl: 0.35, train: 0.15 },
    rainChance: 0.2,
  },
  {
    id: 'sailboat',
    label: { en: 'Sailboat', es: 'Velero' },
    subtitle: {
      en: 'A sailboat adrift on a sea that glows under the stars',
      es: 'Un velero a la deriva en un mar que brilla bajo las estrellas',
    },
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'savanna',
    label: { en: 'Savanna', es: 'Sabana' },
    subtitle: {
      en: 'Giraffes and elephants by the water as the sun sets',
      es: 'Jirafas y elefantes junto al agua mientras se pone el sol',
    },
    ambiencePreset: { vinyl: 0.4, fire: 0.25 },
  },
  {
    id: 'penguins',
    label: { en: 'Antarctica', es: 'Antártida' },
    subtitle: {
      en: 'Curious penguins next to a research station',
      es: 'Unos pingüinos curiosean junto a una base científica',
    },
    ambiencePreset: { vinyl: 0.4 },
  },
] as const

export const SCENE_IDS: readonly SceneId[] = SCENES.map((s) => s.id)
const SCENE_BY_ID = new Map<string, SceneDefinition>(SCENES.map((s) => [s.id, s]))

export const getScene = (id: SceneId): SceneDefinition => SCENE_BY_ID.get(id) ?? SCENES[0]!

export const nextScene = (current: SceneId): SceneId => {
  const idx = SCENES.findIndex((s) => s.id === current)
  return SCENES[(idx + 1) % SCENES.length]!.id
}

/**
 * Rain for one visit to a scene: 0 is dry, and up to 1 it goes from a drizzle
 * to a downpour. `last` is how it was the previous time, which makes the other
 * weather more likely.
 */
export const rollRain = (id: SceneId, last?: number, random: () => number = Math.random): number => {
  const usual = getScene(id).rainChance ?? 0
  if (usual === 0) return 0
  const chance = last === undefined ? usual : last > 0 ? usual * 0.35 : 1 - (1 - usual) * 0.5
  return random() < chance ? 0.3 + random() * 0.7 : 0
}

/** The sounds of a scene, with rain only when it is raining there. */
export const soundsFor = (id: SceneId, rain: number): Partial<Record<AmbienceKey, number>> => {
  const { ambiencePreset } = getScene(id)
  return rain > 0 ? { ...ambiencePreset, rain: Math.round((0.15 + rain * 0.35) * 20) / 20 } : ambiencePreset
}
