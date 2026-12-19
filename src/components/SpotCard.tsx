import type { Shot, Spot } from '@/data/types'
import { VARIANTI, statoSpot } from '@/data/types'
import { useApp } from '@/state'
import { ShotFrame, STATO_COLOR } from './ui-kit'
import { previewLabel, previewOf, useSpotPreview } from '@/services/preview'

export function SpotCard({ spot, shots }: { spot: Spot; shots: Shot[] }) {
  const { openSpot } = useApp()
  useSpotPreview(spot)
  const mine = shots.filter((s) => s.spotId === spot.id)
  const cover = VARIANTI.map((v) => mine.find((s) => s.variante === v)).find((s) => s?.imageId) ?? mine[0]
  return (
    <button onClick={() => openSpot(spot.id)} className="block w-full text-left active:scale-[0.98] transition-transform">
      <ShotFrame imageId={cover?.imageId} previewUrl={previewOf(spot)} previewLabel={previewLabel(spot)} label={spot.nome}>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 pt-12">
          <p className="text-[14px] leading-tight font-semibold text-white">{spot.nome}</p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-300">
            <span className="size-1.5 rounded-full" style={{ background: STATO_COLOR[statoSpot(spot)] }} />
            {spot.citta}
            <span className="tnum ml-auto text-zinc-400">{mine.length}/3</span>
          </div>
        </div>
      </ShotFrame>
    </button>
  )
}
