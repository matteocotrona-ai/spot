import { useEffect } from 'react'
import type { Spot } from '@/data/types'
import { db, getSetting } from '@/storage/localDb'
import { commonsNear, unsplashSearch } from './inspiration'

const pending = new Set<string>()

/**
 * Anteprima dello spot: con la chiave Unsplash una foto di una persona in stile street in quel luogo,
 * altrimenti una foto del luogo da Wikimedia. Viene salvata nello spot.
 */
export function useSpotPreview(spot: Spot | undefined) {
  useEffect(() => {
    if (!spot || pending.has(spot.id)) return
    let cancelled = false
    ;(async () => {
      const hasUnsplash = !!(await getSetting('unsplashKey'))
      const need = spot.previewUrl === undefined || (hasUnsplash && spot.previewFonte !== 'unsplash')
      if (!need || cancelled) return
      pending.add(spot.id)
      try {
        const place = `${spot.landmark || spot.nome} ${spot.citta}`
        if (hasUnsplash) {
          const people = await unsplashSearch(`${place} street style outfit person`).catch(() => [])
          if (people[0]) {
            await db.spots.update(spot.id, { previewUrl: people[0].thumb, previewFonte: 'unsplash' })
            return
          }
        }
        const list = await commonsNear(spot.lat, spot.lng, 30, spot.landmark || spot.nome)
        await db.spots.update(spot.id, { previewUrl: list[0]?.thumb ?? 'none', previewFonte: 'wikimedia' })
      } catch {
        /* offline: riprova alla prossima apertura */
      } finally {
        pending.delete(spot.id)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [spot])
}

export const previewOf = (s?: Spot) => (s?.previewUrl && s.previewUrl !== 'none' ? s.previewUrl : undefined)
export const previewLabel = (s?: Spot) => (s?.previewFonte === 'unsplash' ? 'Esempio di scatto' : 'Anteprima del luogo')
