import { useEffect } from 'react'
import type { Spot } from '@/data/types'
import { db } from '@/storage/localDb'
import { commonsNear } from './inspiration'

const pending = new Set<string>()

/** Recupera (una volta) un'anteprima del luogo e la salva nello spot */
export function useSpotPreview(spot: Spot | undefined) {
  useEffect(() => {
    if (!spot || spot.previewUrl !== undefined || pending.has(spot.id)) return
    pending.add(spot.id)
    commonsNear(spot.lat, spot.lng, 30, `${spot.landmark || spot.nome}`)
      .then((list) => db.spots.update(spot.id, { previewUrl: list[0]?.thumb ?? 'none' }))
      .catch(() => {
        /* offline: riprova alla prossima apertura */
      })
      .finally(() => pending.delete(spot.id))
  }, [spot])
}

export const previewOf = (s?: Spot) => (s?.previewUrl && s.previewUrl !== 'none' ? s.previewUrl : undefined)
