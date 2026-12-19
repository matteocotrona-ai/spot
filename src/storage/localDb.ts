import Dexie, { type EntityTable } from 'dexie'
import type { Setting, Shot, Spot, StoredImage } from '@/data/types'

export const db = new Dexie('spot-regista') as Dexie & {
  spots: EntityTable<Spot, 'id'>
  shots: EntityTable<Shot, 'id'>
  images: EntityTable<StoredImage, 'id'>
  settings: EntityTable<Setting, 'key'>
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

export const uid = () => crypto.randomUUID()

export async function getSetting(key: string): Promise<string> {
  return (await db.settings.get(key))?.value ?? ''
}

export async function setSetting(key: string, value: string) {
  await db.settings.put({ key, value })
}

/** Shot attiva (non archiviata) per spot + variante */
export async function activeShot(spotId: string, variante: Shot['variante']) {
  const all = await db.shots.where({ spotId, variante }).toArray()
  return all.find((s) => !s.archiviata)
}

export async function deleteSpot(spotId: string) {
  const shots = await db.shots.where({ spotId }).toArray()
  await db.transaction('rw', db.spots, db.shots, db.images, async () => {
    await db.images.bulkDelete(shots.map((s) => s.imageId).filter(Boolean) as string[])
    await db.shots.bulkDelete(shots.map((s) => s.id))
    await db.spots.delete(spotId)
  })
}

export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
