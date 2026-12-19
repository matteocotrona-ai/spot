import { getSetting } from '@/storage/localDb'

export interface InspoPhoto {
  id: string
  thumb: string
  full: string
  autore: string
  pagina: string
  fonte: 'Flickr' | 'Unsplash'
}

export async function flickrNear(lat: number, lng: number): Promise<InspoPhoto[]> {
  const key = await getSetting('flickrKey')
  if (!key) return []
  const p = new URLSearchParams({
    method: 'flickr.photos.search',
    api_key: key,
    lat: String(lat),
    lon: String(lng),
    radius: '0.3',
    radius_units: 'km',
    sort: 'interestingness-desc',
    content_type: '1',
    media: 'photos',
    extras: 'url_m,url_l,owner_name,o_dims',
    per_page: '60',
    format: 'json',
    nojsoncallback: '1',
  })
  const res = await fetch(`https://api.flickr.com/services/rest/?${p}`)
  if (!res.ok) throw new Error('Flickr non risponde.')
  const data = await res.json()
  if (data.stat !== 'ok') throw new Error(data.message ?? 'Chiave Flickr non valida.')
  type F = { id: string; owner: string; ownername: string; url_m?: string; url_l?: string; height_m?: number; width_m?: number }
  return (data.photos.photo as F[])
    .filter((f) => f.url_m && (f.height_m ?? 0) > (f.width_m ?? 0)) // solo verticali
    .slice(0, 24)
    .map((f) => ({
      id: `fl-${f.id}`,
      thumb: f.url_m!,
      full: f.url_l ?? f.url_m!,
      autore: f.ownername,
      pagina: `https://www.flickr.com/photos/${f.owner}/${f.id}`,
      fonte: 'Flickr',
    }))
}

export async function unsplashSearch(query: string): Promise<InspoPhoto[]> {
  const key = await getSetting('unsplashKey')
  if (!key || !query) return []
  const res = await fetch(`https://api.unsplash.com/search/photos?orientation=portrait&per_page=20&query=${encodeURIComponent(query)}`, {
    headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' },
  })
  if (!res.ok) throw new Error(res.status === 401 ? 'Chiave Unsplash non valida.' : 'Unsplash non risponde.')
  const data = await res.json()
  type U = { id: string; urls: { small: string; regular: string }; user: { name: string }; links: { html: string } }
  return (data.results as U[]).map((u) => ({
    id: `un-${u.id}`,
    thumb: u.urls.small,
    full: u.urls.regular,
    autore: u.user.name,
    pagina: `${u.links.html}?utm_source=spot_regista&utm_medium=referral`,
    fonte: 'Unsplash',
  }))
}

/** Scarica la foto come Blob; alcuni siti lo bloccano (CORS): in quel caso null */
export async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url, { mode: 'cors' })
    return res.ok ? await res.blob() : null
  } catch {
    return null
  }
}

export function searchLinks(q: string, landmark: string) {
  const tag = landmark.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
  return [
    { label: 'Instagram', url: `https://www.instagram.com/explore/tags/${tag}/` },
    { label: 'Pinterest', url: `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}` },
    { label: 'Google Immagini', url: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}` },
  ]
}
