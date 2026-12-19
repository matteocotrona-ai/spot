export type Variante = 'giorno' | 'notte' | 'candid'
export type Accesso = 'pubblico' | 'privato' | 'pagamento'
export type Luce = 'giorno' | 'golden' | 'tramonto' | 'blue' | 'notte'
export type Posa = 'spalle' | 'camminata' | 'candid' | 'profilo'
export type Focale = '0.5x' | '1x' | '2x' | '3x' | '5x'

export const VARIANTI: Variante[] = ['giorno', 'notte', 'candid']
export const VARIANTE_LABEL: Record<Variante, string> = { giorno: 'Giorno', notte: 'Notte', candid: 'Candid' }
export const ACCESSO_LABEL: Record<Accesso, string> = { pubblico: 'Pubblico', privato: 'Privato / barca', pagamento: 'A pagamento' }
export const LUCE_LABEL: Record<Luce, string> = { giorno: 'Giorno', golden: 'Golden hour', tramonto: 'Tramonto', blue: 'Blue hour', notte: 'Notte' }
export const POSA_LABEL: Record<Posa, string> = { spalle: 'Di spalle', camminata: 'Camminata', candid: 'Candid', profilo: 'Profilo' }

export interface LatLng { lat: number; lng: number }

export interface Outfit {
  capo: string
  fit: string
  grafica: string
  sneakers: string
}

export interface Spot {
  id: string
  citta: string
  nome: string
  lat: number
  lng: number
  photographerOffset?: LatLng
  subjectOffset?: LatLng
  accessibilita: Accesso
  verificato: boolean
  candidato?: boolean
  pianoB: string
  note: string
  timezone: string
  perche?: string
  /** nome ufficiale (inglese) del landmark, per le ricerche */
  landmark?: string
  hashtag?: string
  query?: string
  /** anteprima del luogo da Wikimedia Commons; 'none' se non trovata */
  previewUrl?: string
  previewFonte?: 'unsplash' | 'wikimedia'
  createdAt: number
}

export interface Shot {
  id: string
  spotId: string
  variante: Variante
  luce: Luce
  posa: Posa
  posizioneFotografo: string
  posizioneSoggetto: string
  focale: Focale
  esposizione: string
  orarioIdeale: string
  coloriOutfit: string
  outfit: Outfit
  checklist: string[]
  difetti: string[]
  imageId?: string
  fonteUrl?: string
  archiviata: boolean
  createdAt: number
}

export interface StoredImage {
  id: string
  blob: Blob
  thumb: Blob
}

/** Foto di un luogo senza persona (non occupa i 3 posti Giorno/Notte/Candid) */
export interface LocationPhoto {
  id: string
  spotId: string
  imageId: string
  createdAt: number
}

/** Preferito: una posa della libreria o una foto del feed */
export interface Favorite {
  id: string
  kind: 'pose' | 'photo'
  tab?: 'persone' | 'luoghi' | 'pose'
  data: string // JSON della foto (per kind=photo)
  createdAt: number
}

export interface Setting {
  key: string
  value: string
}

export type SpotStato = 'verificato' | 'da_verificare' | 'privato'

export function statoSpot(s: Spot): SpotStato {
  if (s.accessibilita === 'privato') return 'privato'
  return s.verificato ? 'verificato' : 'da_verificare'
}

export const STATO_LABEL: Record<SpotStato, string> = { verificato: 'Verificato', da_verificare: 'Da verificare', privato: 'Privato' }
