import type { Spot } from '@/data/types'
import { commonsSearchPage, unsplashSearch, type InspoPhoto } from './inspiration'

export type FeedTab = 'persone' | 'luoghi' | 'pose'

const DEFAULT_CITIES = ['Rome', 'London', 'Paris', 'New York', 'Tokyo', 'Milan', 'Barcelona', 'Amsterdam']
const PEOPLE_STYLES = ['street style back view', 'walking away outfit', 'streetwear photo landmark', 'candid street style']
const POSE_QUERIES = ['back view pose street style', 'streetwear pose candid', 'walking away pose outfit', 'leaning wall pose street', 'sitting street pose sneakers', 'night flash street style', 'looking over shoulder street style', 'couple street style back view']

function rotate(list: string[], n: number) {
  return { q: list[n % list.length], round: Math.floor(n / list.length) }
}

/** Pagina n del feed: ogni pagina ruota tra ricerche diverse per variare le idee */
export async function feedPage(tab: FeedTab, n: number, spots: Spot[], city: string | null): Promise<InspoPhoto[]> {
  const cities = city ? [city] : [...new Set(spots.map((s) => s.citta))].concat(spots.length ? [] : DEFAULT_CITIES)
  if (tab === 'persone') {
    const queries = cities.flatMap((c) => PEOPLE_STYLES.map((s) => `${c} ${s}`))
    const { q, round } = rotate(queries, n)
    return unsplashSearch(q, round + 1, 24)
  }
  if (tab === 'luoghi') {
    const own = spots.filter((s) => !city || s.citta === city).map((s) => `${s.landmark || s.nome} ${s.citta}`)
    const keywords = own.length ? own : cities.map((c) => `${c} landmark`)
    const { q, round } = rotate(keywords, n)
    return commonsSearchPage(q, round * 24, 24)
  }
  // pose: con una città scelta cerco pose fotografate lì
  const queries = city ? ['street style pose', 'back view pose outfit', 'candid pose street', 'walking pose streetwear'].map((s) => `${city} ${s}`) : POSE_QUERIES
  const { q, round } = rotate(queries, n)
  return unsplashSearch(q, round + 1, 24)
}
