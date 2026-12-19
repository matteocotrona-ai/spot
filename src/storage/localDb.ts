import Dexie, { type EntityTable } from 'dexie'
import type { Favorite, LocationPhoto, Setting, Shot, Spot, StoredImage } from '@/data/types'
import type { Pose } from '@/data/poses'

export const db = new Dexie('spot-regista') as Dexie & {
  spots: EntityTable<Spot, 'id'>
  shots: EntityTable<Shot, 'id'>
  images: EntityTable<StoredImage, 'id'>
  settings: EntityTable<Setting, 'key'>
  locations: EntityTable<LocationPhoto, 'id'>
  favorites: EntityTable<Favorite, 'id'>
  poses: EntityTable<Pose, 'id'>
}

db.version(1).stores({
  spots: 'id, citta',
  shots: 'id, spotId, [spotId+variante]',
  images: 'id',
  settings: 'key',
})

// v2: niente più spot di esempio. Tolgo quelli della v1 se non contengono foto dell'utente.
const SEED_IDS = ['lon-cabina-bigben', 'lon-tower-bridge', 'rom-colosseo', 'tar-lungomare', 'tar-ponte-girevole']
db.version(2)
  .stores({ spots: 'id, citta', shots: 'id, spotId, [spotId+variante]', images: 'id', settings: 'key' })
  .upgrade(async (tx) => {
    for (const id of SEED_IDS) {
      const shots = await tx.table('shots').where({ spotId: id }).toArray()
      if (shots.some((s: { imageId?: string; createdAt: number }) => s.imageId)) continue
      await tx.table('shots').where({ spotId: id }).delete()
      await tx.table('spots').delete(id)
    }
  })
db.version(3).stores({ spots: 'id, citta', shots: 'id, spotId, [spotId+variante]', images: 'id', settings: 'key', locations: 'id, spotId', favorites: 'id, kind' })
db.version(4).stores({ spots: 'id, citta', shots: 'id, spotId, [spotId+variante]', images: 'id', settings: 'key', locations: 'id, spotId', favorites: 'id, kind', poses: 'id, citta' })

// Se un'altra copia dell'app (vecchia versione) tiene aperto il database, l'aggiornamento resta bloccato
export const DB_BLOCKED_MSG = 'Un’altra copia dell’app è ancora aperta e blocca i dati. Chiudi l’app dal multitasking e anche la scheda in Safari/Chrome, poi riaprila.'
db.on('blocked', () => window.dispatchEvent(new CustomEvent('db-blocked')))
db.on('versionchange', () => {
  db.close()
  location.reload()
  return false
})

export function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(msg)), ms)
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}

export const uid = () => crypto.randomUUID()

export async function getSetting(key: string): Promise<string> {
  return (await withTimeout(db.settings.get(key), 6000, DB_BLOCKED_MSG))?.value ?? ''
}

export async function setSetting(key: string, value: string) {
  await withTimeout(db.settings.put({ key, value }), 6000, DB_BLOCKED_MSG)
}

/** Shot attiva (non archiviata) per spot + variante */
export async function activeShot(spotId: string, variante: Shot['variante']) {
  const all = await db.shots.where({ spotId, variante }).toArray()
  return all.find((s) => !s.archiviata)
}

export async function deleteSpot(spotId: string) {
  const shots = await db.shots.where({ spotId }).toArray()
  const locs = await db.locations.where({ spotId }).toArray()
  await db.transaction('rw', [db.spots, db.shots, db.images, db.locations], async () => {
    await db.images.bulkDelete([...(shots.map((s) => s.imageId).filter(Boolean) as string[]), ...locs.map((l) => l.imageId)])
    await db.locations.bulkDelete(locs.map((l) => l.id))
    await db.shots.bulkDelete(shots.map((s) => s.id))
    await db.spots.delete(spotId)
  })
}

export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
