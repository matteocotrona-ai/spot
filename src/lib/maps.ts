import type { LatLng } from '@/data/types'

export type Navigatore = 'google' | 'apple'

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent)

export function navUrl(p: LatLng, nav: Navigatore) {
  if (nav === 'apple') return `https://maps.apple.com/?daddr=${p.lat},${p.lng}&dirflg=w`
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`
}

/** Percorso a più tappe (Google Maps, a piedi) */
export function walkUrl(points: LatLng[]) {
  if (points.length === 0) return ''
  const s = (p: LatLng) => `${p.lat},${p.lng}`
  const dest = points[points.length - 1]
  const mid = points.slice(0, -1)
  const wp = mid.length ? `&waypoints=${encodeURIComponent(mid.map(s).join('|'))}` : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${s(dest)}${wp}&travelmode=walking`
}

export function distanceM(a: LatLng, b: LatLng) {
  const R = 6371000
  const toRad = (x: number) => (x * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function fmtDistance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`
}
