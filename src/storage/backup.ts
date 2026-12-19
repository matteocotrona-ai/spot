import JSZip from 'jszip'
import type { Favorite, LocationPhoto, Shot, Spot } from '@/data/types'
import type { Pose } from '@/data/poses'
import { db, setSetting } from './localDb'

const SECRET = ['geminiKey', 'flickrKey', 'unsplashKey']

export async function exportZip(): Promise<Blob> {
  const zip = new JSZip()
  const [spots, shots, images, settings, locations, favorites, poses] = await Promise.all([db.spots.toArray(), db.shots.toArray(), db.images.toArray(), db.settings.toArray(), db.locations.toArray(), db.favorites.toArray(), db.poses.toArray()])
  zip.file('spots.json', JSON.stringify({ versione: 2, esportato: new Date().toISOString(), spots, shots, locations, favorites, poses, settings: settings.filter((s) => !SECRET.includes(s.key)) }, null, 2))
  for (const img of images) {
    zip.file(`photos/${img.id}.jpg`, img.blob)
    zip.file(`photos/${img.id}.thumb.jpg`, img.thumb)
  }
  const out = await zip.generateAsync({ type: 'blob' })
  await setSetting('lastBackup', String(Date.now()))
  return out
}

export async function importZip(file: Blob): Promise<{ spots: number; shots: number }> {
  const zip = await JSZip.loadAsync(file)
  const json = zip.file('spots.json')
  if (!json) throw new Error('Il file non contiene spots.json: non è un backup di questa app.')
  const data = JSON.parse(await json.async('string')) as { spots: Spot[]; shots: Shot[]; locations?: LocationPhoto[]; favorites?: Favorite[]; poses?: Pose[]; settings?: { key: string; value: string }[] }
  const ids = new Set([...(data.shots.map((s) => s.imageId).filter(Boolean) as string[]), ...(data.locations ?? []).map((l) => l.imageId), ...((data.poses ?? []).map((p) => p.imageId).filter(Boolean) as string[])])
  const images: { id: string; blob: Blob; thumb: Blob }[] = []
  for (const id of ids) {
    const b = zip.file(`photos/${id}.jpg`)
    const t = zip.file(`photos/${id}.thumb.jpg`)
    if (!b) continue
    const blob = new Blob([await b.async('arraybuffer')], { type: 'image/jpeg' })
    const thumb = t ? new Blob([await t.async('arraybuffer')], { type: 'image/jpeg' }) : blob
    images.push({ id, blob, thumb })
  }
  await db.transaction('rw', [db.spots, db.shots, db.images, db.settings, db.locations, db.favorites, db.poses], async () => {
    await Promise.all([db.spots.clear(), db.shots.clear(), db.images.clear()])
    await db.spots.bulkPut(data.spots)
    await db.shots.bulkPut(data.shots)
    await Promise.all([db.locations.clear(), db.favorites.clear()])
    await db.locations.bulkPut(data.locations ?? [])
    await db.favorites.bulkPut(data.favorites ?? [])
    await db.poses.clear()
    await db.poses.bulkPut(data.poses ?? [])
    await db.images.bulkPut(images)
    if (data.settings) await db.settings.bulkPut(data.settings.filter((s) => !SECRET.includes(s.key)))
  })
  return { spots: data.spots.length, shots: data.shots.length }
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
