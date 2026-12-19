import { useState } from 'react'
import { Drawer } from 'vaul'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink, Heart, Loader2, Maximize2, Sparkles, X } from 'lucide-react'
import type { InspoPhoto } from '@/services/inspiration'
import { fetchBlob } from '@/services/inspiration'
import type { FeedTab } from '@/services/feed'
import { db } from '@/storage/localDb'
import { useApp } from '@/state'
import { cn } from '@/lib/utils'
import { toggleFavorite } from './PoseLibrary'
import { PrimaryButton, SecondaryButton } from './ui-kit'

/** Azioni su una foto del feed: preferiti, analisi come riferimento, vista a schermo intero */
export function PhotoSheet({ photo, tab, onClose }: { photo: InspoPhoto | null; tab: FeedTab; onClose: () => void }) {
  const { startAdd, openReference } = useApp()
  const fav = useLiveQuery(() => (photo ? db.favorites.get(photo.id) : undefined), [photo?.id])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const use = async () => {
    if (!photo) return
    setBusy(true)
    setErr('')
    const blob = await fetchBlob(photo.full)
    setBusy(false)
    if (!blob) return setErr('Questo sito non permette di scaricare la foto: apri l’originale e fai uno screenshot.')
    onClose()
    startAdd({ blob, fonteUrl: photo.pagina })
  }

  return (
    <Drawer.Root open={!!photo} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[600] bg-black/60" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[600] mx-auto flex max-h-[94dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          {photo && (
            <>
              <div className="flex items-center gap-3 px-5 pt-3 pb-3">
                <div className="min-w-0 flex-1">
                  <Drawer.Title className="truncate text-[16px] font-semibold">{photo.autore}</Drawer.Title>
                  <Drawer.Description className="text-[12px] text-zinc-400">Foto da {photo.fonte}</Drawer.Description>
                </div>
                <a href={photo.pagina} target="_blank" rel="noreferrer" aria-label="Apri originale" className="grid size-9 place-items-center rounded-full bg-white/8">
                  <ExternalLink className="size-4" />
                </a>
                <button aria-label="Chiudi" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-white/8">
                  <X className="size-4.5" />
                </button>
              </div>
              <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-3">
                <img src={photo.thumb} alt="" className="mx-auto max-h-[58dvh] rounded-2xl object-contain" />
                {err && <p className="mt-3 text-[13px] text-red-300">{err}</p>}
              </div>
              <div className="pb-safe grid grid-cols-[auto_auto_1fr] gap-2 border-t border-white/6 px-4 pt-3 pb-3">
                <SecondaryButton aria-label="Preferita" onClick={() => toggleFavorite(photo.id, 'photo', JSON.stringify(photo), tab)} className="px-4">
                  <Heart className={cn('size-5', fav && 'fill-shutter text-shutter')} />
                </SecondaryButton>
                <SecondaryButton aria-label="Riferimento a schermo intero" onClick={() => openReference({ url: photo.full, titolo: photo.autore, grande: 'Riferimento', sotto: `Foto da ${photo.fonte}`, righe: [] })} className="px-4">
                  <Maximize2 className="size-5" />
                </SecondaryButton>
                <PrimaryButton onClick={use} disabled={busy}>
                  {busy ? <Loader2 className="size-4.5 animate-spin" /> : <Sparkles className="size-4.5" />} Analizza e salva
                </PrimaryButton>
              </div>
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
