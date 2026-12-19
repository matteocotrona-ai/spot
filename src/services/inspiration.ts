import { getSetting } from '@/storage/localDb'

export interface InspoPhoto {
  id: string
  thumb: string
  full: string
  autore: string
  pagina: string
  fonte: 'Flickr' | 'Unsplash' | 'Wikimedia'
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

export async function unsplashSearch(query: string, page = 1, perPage = 20): Promise<InspoPhoto[]> {
  const key = await getSetting('unsplashKey')
  if (!key || !query) return []
  const res = await fetch(`https://api.unsplash.com/search/photos?orientation=portrait&per_page=${perPage}&page=${page}&query=${encodeURIComponent(query)}`, {
    headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' },
  })
  if (!res.ok) throw new Error(res.status === 401 ? 'Chiave Unsplash non valida.' : res.status === 403 ? 'Limite Unsplash raggiunto (50 richieste all’ora con la chiave gratuita). Riprova più tardi.' : 'Unsplash non risponde.')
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

type CommonsPage = { pageid: number; title: string; index?: number; imageinfo?: { thumburl: string; width: number; height: number; descriptionurl: string; extmetadata?: { Artist?: { value: string } } }[] }

async function commonsQuery(params: Record<string, string>, keyword: string): Promise<InspoPhoto[]> {
  const p = new URLSearchParams({ action: 'query', format: 'json', origin: '*', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist', iiurlwidth: '330', ...params })
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${p}`)
  if (!res.ok) throw new Error('Wikimedia non risponde.')
  const data = await res.json()
  const words = keyword.toLowerCase().split(/\s+/).filter((w) => w.length > 3)
  return Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)
    .filter((pg) => pg.imageinfo?.[0]?.thumburl && /\.(jpe?g|png|webp)$/i.test(pg.title))
    .map((pg) => {
      const i = pg.imageinfo![0]
      const t = pg.title.toLowerCase()
      // landmark nel titolo > formato verticale > ordine originale
      const score = (words.length && words.every((w) => t.includes(w)) ? 4 : words.some((w) => t.includes(w)) ? 2 : 0) + (i.height > i.width ? 1 : 0) - (pg.index ?? 0) / 1000
      return { pg, score }
    })
    .sort((a, b) => b.score - a.score)
    .map(({ pg }) => {
      const i = pg.imageinfo![0]
      return {
        id: `wm-${pg.pageid}`,
        thumb: i.thumburl,
        full: i.thumburl.replace(/\/\d+px-/, '/1280px-'),
        autore: (i.extmetadata?.Artist?.value ?? 'Wikimedia').replace(/<[^>]+>/g, '').trim().slice(0, 40) || 'Wikimedia',
        pagina: i.descriptionurl,
        fonte: 'Wikimedia' as const,
      }
    })
}

/** Una pagina di risultati Wikimedia per parola chiave (per lo scroll infinito) */
export async function commonsSearchPage(keyword: string, offset: number, limit = 30): Promise<InspoPhoto[]> {
  return commonsQuery({ generator: 'search', gsrsearch: `${keyword} filetype:bitmap`, gsrnamespace: '6', gsrlimit: String(limit), gsroffset: String(offset) }, '')
}

/** Foto libere di Wikimedia Commons: per nome del luogo e scattate entro 400 m (senza chiave) */
export async function commonsNear(lat: number, lng: number, limit = 40, keyword = ''): Promise<InspoPhoto[]> {
  const [byName, near] = await Promise.all([
    keyword ? commonsQuery({ generator: 'search', gsrsearch: `${keyword} filetype:bitmap`, gsrnamespace: '6', gsrlimit: String(limit) }, keyword).catch(() => []) : Promise.resolve([]),
    commonsQuery({ generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '400', ggsnamespace: '6', ggslimit: String(limit) }, keyword),
  ])
  const seen = new Set<string>()
  return [...byName, ...near].filter((p) => !seen.has(p.id) && !!seen.add(p.id))
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

export interface SearchTarget {
  nome: string
  citta: string
  landmark?: string
  hashtag?: string
  query?: string
}

/** Ricerche già impostate per trovare foto nello stile giusto sui social */
export function searchLinks(t: SearchTarget) {
  const place = `${t.landmark || t.nome} ${t.citta}`.trim()
  const tag = slug(t.hashtag || t.landmark || t.nome)
  const style = t.query || `${place} photo spot outfit`
  return [
    { label: 'Pinterest', url: `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(`${place} photo spot outfit back view`)}` },
    { label: 'TikTok', url: `https://www.tiktok.com/search?q=${encodeURIComponent(`${place} photo spot`)}` },
    { label: `Instagram #${tag}`, url: `https://www.instagram.com/explore/tags/${tag}/` },
    { label: 'Google Immagini', url: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${style} street style back view`)}` },
  ]
}
