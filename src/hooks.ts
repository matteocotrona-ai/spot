import { useLiveQuery } from 'dexie-react-hooks'
import type { Shot, Spot } from '@/data/types'
import { db } from '@/storage/localDb'

export function useSpots(): Spot[] {
  return useLiveQuery(() => db.spots.toArray(), []) ?? []
}

export function useActiveShots(): Shot[] {
  return useLiveQuery(() => db.shots.filter((s) => !s.archiviata).toArray(), []) ?? []
}

export function useSetting(key: string): string | undefined {
  return useLiveQuery(async () => (await db.settings.get(key))?.value ?? '', [key])
}

export function haptic() {
  navigator.vibrate?.(8)
}
