import exifr from 'exifr'
import type { LatLng } from '@/data/types'

export interface PhotoMeta {
  gps?: LatLng
  scattata?: Date
}

/** Legge GPS e data di scatto dai metadati della foto originale (prima della compressione, che li toglie) */
export async function readPhotoMeta(file: Blob): Promise<PhotoMeta> {
  try {
    const data = await exifr.parse(file, { gps: true, pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'] })
    if (!data) return {}
    const lat = data.latitude
    const lng = data.longitude
    const gps = typeof lat === 'number' && typeof lng === 'number' && !(lat === 0 && lng === 0) ? { lat, lng } : undefined
    const d = data.DateTimeOriginal ?? data.CreateDate
    return { gps, scattata: d instanceof Date && !isNaN(d.getTime()) ? d : undefined }
  } catch {
    return {}
  }
}
