import type { SceneId } from '../../../shared/scenes.ts'
import type { SceneFactory } from './pixels.ts'

/** Every scene travels in its own file: a visit only downloads what it gets to see. */
const LOADERS: Record<SceneId, () => Promise<SceneFactory>> = {
  study: () => import('./study.ts').then((m) => m.createStudy),
  kitten: () => import('./kitten.ts').then((m) => m.createKitten),
  cafe: () => import('./cafe.ts').then((m) => m.createCafe),
  cowork: () => import('./cowork.ts').then((m) => m.createCowork),
  storm: () => import('./storm.ts').then((m) => m.createStorm),
  cabin: () => import('./cabin.ts').then((m) => m.createCabin),
  train: () => import('./train.ts').then((m) => m.createTrain),
  terrace: () => import('./terrace.ts').then((m) => m.createTerrace),
  desk: () => import('./desk.ts').then((m) => m.createDesk),
  hearth: () => import('./hearth.ts').then((m) => m.createHearth),
  campfire: () => import('./campfire.ts').then((m) => m.createCampfire),
  beach: () => import('./beach.ts').then((m) => m.createBeach),
  sakura: () => import('./sakura.ts').then((m) => m.createSakura),
  aurora: () => import('./aurora.ts').then((m) => m.createAurora),
  ocean: () => import('./ocean.ts').then((m) => m.createOcean),
  balloons: () => import('./balloons.ts').then((m) => m.createBalloons),
  moon: () => import('./moon.ts').then((m) => m.createMoon),
  desert: () => import('./desert.ts').then((m) => m.createDesert),
  ramen: () => import('./ramen.ts').then((m) => m.createRamen),
  onsen: () => import('./onsen.ts').then((m) => m.createOnsen),
  road: () => import('./road.ts').then((m) => m.createRoad),
  metro: () => import('./metro.ts').then((m) => m.createMetro),
  library: () => import('./library.ts').then((m) => m.createLibrary),
  ship: () => import('./ship.ts').then((m) => m.createShip),
  airport: () => import('./airport.ts').then((m) => m.createAirport),
  office: () => import('./office.ts').then((m) => m.createOffice),
  booth: () => import('./booth.ts').then((m) => m.createBooth),
  aquarium: () => import('./aquarium.ts').then((m) => m.createAquarium),
  neon: () => import('./neon.ts').then((m) => m.createNeon),
  jungle: () => import('./jungle.ts').then((m) => m.createJungle),
  servers: () => import('./servers.ts').then((m) => m.createServers),
  arcade: () => import('./arcade.ts').then((m) => m.createArcade),
  records: () => import('./records.ts').then((m) => m.createRecords),
  laundromat: () => import('./laundromat.ts').then((m) => m.createLaundromat),
  diner: () => import('./diner.ts').then((m) => m.createDiner),
  cinema: () => import('./cinema.ts').then((m) => m.createCinema),
  greenhouse: () => import('./greenhouse.ts').then((m) => m.createGreenhouse),
  observatory: () => import('./observatory.ts').then((m) => m.createObservatory),
  bakery: () => import('./bakery.ts').then((m) => m.createBakery),
  clocks: () => import('./clocks.ts').then((m) => m.createClocks),
  wizard: () => import('./wizard.ts').then((m) => m.createWizard),
  classroom: () => import('./classroom.ts').then((m) => m.createClassroom),
  venice: () => import('./venice.ts').then((m) => m.createVenice),
  tulips: () => import('./tulips.ts').then((m) => m.createTulips),
  lisbon: () => import('./lisbon.ts').then((m) => m.createLisbon),
  sailboat: () => import('./sailboat.ts').then((m) => m.createSailboat),
  savanna: () => import('./savanna.ts').then((m) => m.createSavanna),
  penguins: () => import('./penguins.ts').then((m) => m.createPenguins),
}

const loaded = new Map<SceneId, SceneFactory>()

/** The scene, if it is already here. */
export const getSceneFactory = (id: SceneId): SceneFactory | undefined => loaded.get(id)

export const loadScene = async (id: SceneId): Promise<SceneFactory> => {
  const factory = loaded.get(id) ?? (await LOADERS[id]())
  loaded.set(id, factory)
  return factory
}
