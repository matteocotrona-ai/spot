import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Grid3x3, X } from 'lucide-react'
import { useApp } from '@/state'
import { useImageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'

/** Foto di riferimento a schermo intero (spot o posa), da guardare prima di scattare con la fotocamera del telefono */
export function ReferenceView() {
  const { reference: r, openReference } = useApp()
  const local = useImageUrl(r?.imageId, 'blob')
  const url = local ?? r?.url
  const [grid, setGrid] = useState(true)
  const [hud, setHud] = useState(true)

  return (
    <AnimatePresence>
      {r && (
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
            {hud && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="pt-safe absolute top-0 right-0 p-4">
                  <button aria-label="Chiudi" onClick={(e) => (e.stopPropagation(), openReference(null))} className="glass grid size-12 place-items-center rounded-full">
                    <X className="size-5" />
                  </button>
                </div>
                <div className="pb-safe absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-5 pt-20">
                  <div className="min-w-0">
                    <p className="tnum text-[28px] leading-none font-semibold text-shutter">{r.grande}</p>
                    <p className="tnum mt-1.5 text-[15px] text-white">{r.sotto}</p>
                    {r.righe.map((t) => (
                      <p key={t} className="mt-1 max-w-[18rem] text-[13px] leading-snug text-zinc-300">
                        {t}
                      </p>
                    ))}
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
