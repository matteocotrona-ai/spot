import type { LatLng } from '@/data/types'

let last = 0

/** Cerca un luogo su OpenStreetMap (Nominatim, max 1 richiesta al secondo) */
export async function geocode(query: string): Promise<LatLng | null> {
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=it&q=${encodeURIComponent(query)}`)
    if (!res.ok) return null
    const [hit] = await res.json()
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
  } catch {
    return null
  }
}
