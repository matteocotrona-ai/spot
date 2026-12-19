import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { Grid3x3, X } from 'lucide-react'
import { db } from '@/storage/localDb'
import { useApp } from '@/state'
import { useImageUrl } from '@/lib/images'
import { LUCE_LABEL } from '@/data/types'
import { cn } from '@/lib/utils'

/** Foto di riferimento a schermo intero, da guardare prima di scattare con la fotocamera del telefono */
export function ReferenceView() {
  const { referenceShotId, openReference } = useApp()
  const shot = useLiveQuery(() => (referenceShotId ? db.shots.get(referenceShotId) : undefined), [referenceShotId])
  const url = useImageUrl(shot?.imageId, 'blob')
  const [grid, setGrid] = useState(true)
  const [hud, setHud] = useState(true)

  return (
    <AnimatePresence>
      {referenceShotId && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[700] bg-black" onClick={() => setHud((h) => !h)}>
          <div className="absolute inset-0 grid place-items-center">
            <div className="relative aspect-[9/16] max-h-full w-full max-w-[56.25dvh]">
              {url && <img src={url} alt="" className="absolute inset-0 size-full object-cover" />}
              {grid && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="border-[0.5px] border-white/35" />
                  ))}
                </div>
              )}
            </div>
          </div>
          <AnimatePresence>
            {hud && shot && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="pt-safe absolute top-0 right-0 p-4">
                  <button aria-label="Chiudi" onClick={(e) => (e.stopPropagation(), openReference(null))} className="glass grid size-12 place-items-center rounded-full">
                    <X className="size-5" />
                  </button>
                </div>
                <div className="pb-safe absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/85 to-transparent p-5 pt-16">
                  <div>
                    <p className="tnum text-[28px] leading-none font-semibold text-shutter">{shot.focale}</p>
                    <p className="tnum mt-1.5 text-[15px] text-white">
                      {shot.esposizione || '0 EV'} · {LUCE_LABEL[shot.luce]}
                    </p>
                    <p className="mt-1 max-w-[16rem] text-[13px] text-zinc-300">{shot.posizioneFotografo}</p>
                  </div>
                  <button
                    aria-label="Griglia"
                    onClick={(e) => (e.stopPropagation(), setGrid((g) => !g))}
                    className={cn('grid size-12 shrink-0 place-items-center rounded-full', grid ? 'bg-white text-ink' : 'glass text-white')}
                  >
                    <Grid3x3 className="size-5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
