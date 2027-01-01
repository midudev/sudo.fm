/**
 * Pixel-art scenarios: names, sounds and weather of each one. Which one comes
 * up on a visit is decided in sceneBag.ts.
 */
import type { AmbienceKey } from './ambience.ts'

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
  | 'laundromat'
  | 'diner'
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
  label: string
  subtitle: string
  /** Recommended ambient sound mix when the user clicks "Ambiente de la escena". */
  ambiencePreset: Partial<Record<AmbienceKey, number>>
  /** How often it rains when this scene shows up. Without it, the scene has its own weather. */
  rainChance?: number
}

export const SCENES: readonly SceneDefinition[] = [
  {
    id: 'study',
    label: 'Estudio',
    subtitle: 'Alguien estudia de noche mientras la ciudad duerme',
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.45,
  },
  {
    id: 'kitten',
    label: 'Gatito',
    subtitle: 'Un gato en el tejado mirando la luna',
    ambiencePreset: { fire: 0.35, vinyl: 0.4 },
    rainChance: 0.3,
  },
  {
    id: 'cafe',
    label: 'Café',
    subtitle: 'Cafetería reflejada en la calle mojada',
    ambiencePreset: { cafe: 0.5 },
    rainChance: 0.6,
  },
  {
    id: 'cowork',
    label: 'Coworking',
    subtitle: 'Gente trabajando en la mesa larga de una cafetería al atardecer',
    ambiencePreset: { cafe: 0.5, vinyl: 0.35 },
    rainChance: 0.4,
  },
  {
    id: 'storm',
    label: 'Tormenta',
    subtitle: 'Un faro en mitad de la tormenta',
    ambiencePreset: { storm: 0.55 },
  },
  {
    id: 'cabin',
    label: 'Cabaña',
    subtitle: 'Cabaña humeante en un claro nevado',
    ambiencePreset: { fire: 0.55 },
  },
  {
    id: 'train',
    label: 'Tren',
    subtitle: 'Tren cruzando un viaducto al amanecer',
    ambiencePreset: { train: 0.25 },
    rainChance: 0.35,
  },
  {
    id: 'terrace',
    label: 'Azotea',
    subtitle: 'Azotea al atardecer con guirnaldas de luz',
    ambiencePreset: { vinyl: 0.4, cafe: 0.25 },
    rainChance: 0.3,
  },
  {
    id: 'desk',
    label: 'Escritorio',
    subtitle: 'Una chica escribe con los cascos puestos y el gato duerme en la ventana',
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.45,
  },
  {
    id: 'hearth',
    label: 'Chimenea',
    subtitle: 'Un beagle duerme frente a la chimenea',
    ambiencePreset: { fire: 0.6 },
    rainChance: 0.35,
  },
  {
    id: 'campfire',
    label: 'Campamento',
    subtitle: 'Un gato duerme junto a la hoguera, bajo las estrellas',
    ambiencePreset: { fire: 0.55 },
  },
  {
    id: 'beach',
    label: 'Playa',
    subtitle: 'La luna sobre el mar entre palmeras',
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'sakura',
    label: 'Cerezos',
    subtitle: 'Un torii en el agua mientras caen pétalos de cerezo',
    ambiencePreset: { vinyl: 0.4 },
    rainChance: 0.25,
  },
  {
    id: 'aurora',
    label: 'Aurora',
    subtitle: 'Aurora boreal sobre un lago helado',
    ambiencePreset: { fire: 0.3, vinyl: 0.3 },
  },
  {
    id: 'ocean',
    label: 'Océano',
    subtitle: 'Una ballena cruza despacio bajo el agua',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'balloons',
    label: 'Globos',
    subtitle: 'Globos aerostáticos sobre un valle al amanecer',
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'moon',
    label: 'Luna',
    subtitle: 'La Tierra vista desde la superficie lunar',
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'desert',
    label: 'Desierto',
    subtitle: 'Una furgoneta aparcada bajo la Vía Láctea',
    ambiencePreset: { fire: 0.4, vinyl: 0.3 },
  },
  {
    id: 'ramen',
    label: 'Ramen',
    subtitle: 'Un puesto de ramen en una noche de lluvia',
    ambiencePreset: { cafe: 0.35 },
    rainChance: 0.5,
  },
  {
    id: 'onsen',
    label: 'Termas',
    subtitle: 'Capibaras en remojo en unas aguas termales mientras nieva',
    ambiencePreset: { vinyl: 0.4 },
  },
  {
    id: 'road',
    label: 'Autopista',
    subtitle: 'Un coche hacia un atardecer de neón que no se acaba',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'metro',
    label: 'Metro',
    subtitle: 'El último metro a casa, con medio vagón dormido',
    ambiencePreset: { train: 0.45, vinyl: 0.3 },
    rainChance: 0.4,
  },
  {
    id: 'library',
    label: 'Biblioteca',
    subtitle: 'Alguien lee de madrugada en una biblioteca enorme',
    ambiencePreset: { fire: 0.25, vinyl: 0.35 },
    rainChance: 0.4,
  },
  {
    id: 'ship',
    label: 'Nave',
    subtitle: 'Una tripulante y su robot frente a un planeta con anillos',
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'airport',
    label: 'Aeropuerto',
    subtitle: 'Un último correo en la puerta de embarque al atardecer',
    ambiencePreset: { cafe: 0.3, vinyl: 0.35 },
    rainChance: 0.3,
  },
  {
    id: 'office',
    label: 'Oficina',
    subtitle: 'Un equipo de producto trabajando con la ciudad a sus pies',
    ambiencePreset: { cafe: 0.25, vinyl: 0.35 },
    rainChance: 0.3,
  },
  {
    id: 'booth',
    label: 'Radio',
    subtitle: 'Dos locutores en directo en la cabina, de madrugada',
    ambiencePreset: { vinyl: 0.5 },
    rainChance: 0.4,
  },
  {
    id: 'aquarium',
    label: 'Acuario',
    subtitle: 'Medusas y una manta raya tras el cristal más grande de la ciudad',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'neon',
    label: 'Neón',
    subtitle: 'Una azotea sobre una ciudad donde el tráfico vuela',
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.55,
  },
  {
    id: 'jungle',
    label: 'Selva',
    subtitle: 'Un templo olvidado junto a una cascada',
    ambiencePreset: { vinyl: 0.35 },
    rainChance: 0.35,
  },
  {
    id: 'servers',
    label: 'Centro de datos',
    subtitle: 'Turno de noche en un pasillo de servidores',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'arcade',
    label: 'Recreativos',
    subtitle: 'Alguien juega en un salón de máquinas lleno de neones',
    ambiencePreset: { vinyl: 0.4, cafe: 0.2 },
  },
  {
    id: 'records',
    label: 'Vinilos',
    subtitle: 'Una tarde rebuscando entre cajas en la tienda de discos',
    ambiencePreset: { vinyl: 0.55 },
    rainChance: 0.35,
  },
  {
    id: 'laundromat',
    label: 'Lavandería',
    subtitle: 'Alguien lee de madrugada mientras giran las lavadoras',
    ambiencePreset: { vinyl: 0.4 },
    rainChance: 0.45,
  },
  {
    id: 'diner',
    label: 'Diner',
    subtitle: 'La única esquina encendida en una calle vacía',
    ambiencePreset: { cafe: 0.4, vinyl: 0.3 },
    rainChance: 0.6,
  },
  {
    id: 'cinema',
    label: 'Cine',
    subtitle: 'La última sesión del día, vista desde las últimas filas',
    ambiencePreset: { vinyl: 0.35 },
  },
  {
    id: 'greenhouse',
    label: 'Invernadero',
    subtitle: 'Alguien riega las plantas en un invernadero antiguo por la mañana',
    ambiencePreset: { vinyl: 0.35 },
    rainChance: 0.5,
  },
  {
    id: 'observatory',
    label: 'Observatorio',
    subtitle: 'Una astrónoma mira las estrellas con la cúpula abierta',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'bakery',
    label: 'Panadería',
    subtitle: 'Los primeros panes salen del horno antes de que amanezca',
    ambiencePreset: { fire: 0.5 },
    rainChance: 0.35,
  },
  {
    id: 'clocks',
    label: 'Relojería',
    subtitle: 'Un relojero arregla un reloj rodeado de péndulos',
    ambiencePreset: { vinyl: 0.5 },
  },
  {
    id: 'wizard',
    label: 'Torre del mago',
    subtitle: 'Un mago remueve su caldero mientras el búho vigila',
    ambiencePreset: { fire: 0.45, vinyl: 0.3 },
  },
  {
    id: 'classroom',
    label: 'Aula',
    subtitle: 'Alguien se queda leyendo en clase cuando ya se han ido todos',
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.3,
  },
  {
    id: 'venice',
    label: 'Venecia',
    subtitle: 'Una góndola cruza el canal al anochecer',
    ambiencePreset: { vinyl: 0.45 },
    rainChance: 0.35,
  },
  {
    id: 'tulips',
    label: 'Molinos',
    subtitle: 'Alguien pasa en bici entre tulipanes y molinos',
    ambiencePreset: { vinyl: 0.4 },
    rainChance: 0.2,
  },
  {
    id: 'lisbon',
    label: 'Tranvía',
    subtitle: 'El tranvía 28 baja hacia el río entre azulejos',
    ambiencePreset: { vinyl: 0.35, train: 0.15 },
    rainChance: 0.2,
  },
  {
    id: 'sailboat',
    label: 'Velero',
    subtitle: 'Un velero a la deriva en un mar que brilla bajo las estrellas',
    ambiencePreset: { vinyl: 0.45 },
  },
  {
    id: 'savanna',
    label: 'Sabana',
    subtitle: 'Jirafas y elefantes junto al agua mientras se pone el sol',
    ambiencePreset: { vinyl: 0.4, fire: 0.25 },
  },
  {
    id: 'penguins',
    label: 'Antártida',
    subtitle: 'Unos pingüinos curiosean junto a una base científica',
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
