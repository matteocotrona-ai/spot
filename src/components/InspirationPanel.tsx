import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { ExternalLink, Loader2, Sparkles, X } from 'lucide-react'
import { useApp } from '@/state'
import { commonsNear, fetchBlob, flickrNear, searchLinks, unsplashSearch, type InspoPhoto } from '@/services/inspiration'
import { filterByStyle } from '@/services/aiAnalyzer'
import { useSetting } from '@/hooks'
import { cn } from '@/lib/utils'

export function InspirationPanel() {
  const { inspiration: t, openInspiration, startAdd, setSettingsOpen } = useApp()
  const flickrKey = useSetting('flickrKey')
  const unsplashKey = useSetting('unsplashKey')
  const [photos, setPhotos] = useState<InspoPhoto[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [kept, setKept] = useState<Set<string> | null>(null)
  const [filtering, setFiltering] = useState(false)
  const [using, setUsing] = useState('')

  useEffect(() => {
    if (!t) return
    setPhotos([])
    setKept(null)
    setErrors([])
    setLoading(true)
    Promise.allSettled([flickrNear(t.lat, t.lng), unsplashSearch(t.query || `${t.landmark} ${t.citta}`), commonsNear(t.lat, t.lng, 40, t.landmark)]).then((r) => {
      const ok: InspoPhoto[] = []
      const errs: string[] = []
      r.forEach((x) => (x.status === 'fulfilled' ? ok.push(...x.value) : errs.push((x.reason as Error).message)))
      // alterna le fonti
      const fl = ok.filter((p) => p.fonte === 'Flickr')
      const un = ok.filter((p) => p.fonte === 'Unsplash')
      const wm = ok.filter((p) => p.fonte === 'Wikimedia')
      const mixed: InspoPhoto[] = []
      for (let i = 0; i < Math.max(fl.length, un.length, wm.length); i++) {
        if (fl[i]) mixed.push(fl[i])
        if (un[i]) mixed.push(un[i])
        if (wm[i]) mixed.push(wm[i])
      }
      setPhotos(mixed)
      setErrors(errs)
      setLoading(false)
    })
  }, [t])

  const filterAi = async () => {
    setFiltering(true)
    try {
      const batch = photos.slice(0, 12)
      const blobs = await Promise.all(batch.map((p) => fetchBlob(p.thumb)))
      const ok = batch.filter((_, i) => blobs[i])
      const idx = await filterByStyle(blobs.filter(Boolean) as Blob[])
      setKept(new Set(idx.map((i) => ok[i]?.id).filter(Boolean) as string[]))
    } catch (e) {
      setErrors([(e as Error).message])
    } finally {
      setFiltering(false)
    }
  }

  const use = async (p: InspoPhoto) => {
    setUsing(p.id)
    const blob = await fetchBlob(p.full)
    setUsing('')
    if (!blob) {
      alert('Questo sito non permette di scaricare la foto. Apri l’originale e fai uno screenshot.')
      return
    }
    startAdd({ blob, spotId: t?.spotId, fonteUrl: p.pagina })
  }

  const shown = kept ? photos.filter((p) => kept.has(p.id)) : photos
  const noKeys = !flickrKey && !unsplashKey

  return (
    <Drawer.Root open={!!t} onOpenChange={(o) => !o && openInspiration(null)}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[650] bg-black/50" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[650] mx-auto flex h-[90dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          {t && (
            <>
              <div className="flex items-start gap-3 px-5 pt-3 pb-3">
                <div className="min-w-0 flex-1">
                  <Drawer.Title className="font-heading text-[22px] leading-tight font-bold">Ispirazione</Drawer.Title>
                  <Drawer.Description className="text-[13px] text-zinc-400">
                    {t.nome} · foto scattate entro 300 m e ricerche simili
                  </Drawer.Description>
                </div>
                <button aria-label="Chiudi" onClick={() => openInspiration(null)} className="grid size-9 place-items-center rounded-full bg-white/8">
                  <X className="size-4.5" />
                </button>
              </div>

              <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-8">
                <div className="grid grid-cols-2 gap-2">
                  {searchLinks(t).map((l) => (
                    <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="flex h-10 min-w-0 items-center justify-center gap-1 truncate rounded-xl bg-white/6 px-2 text-[13px]">
                      {l.label} <ExternalLink className="size-3" />
                    </a>
                  ))}
                </div>
                <p className="text-[12px] text-zinc-500">Pinterest e TikTok trovano meglio le foto di spalle con outfit; Instagram cerca solo per hashtag. Trovata quella giusta, fai uno screenshot e caricalo in Aggiungi.</p>

                {noKeys && (
                  <button onClick={() => (openInspiration(null), setSettingsOpen(true))} className="w-full rounded-2xl bg-white/5 p-3 text-left text-[13px] text-zinc-400">
                    Qui sotto vedi foto libere di Wikimedia scattate in questo punto. Con la chiave Unsplash (Impostazioni) arrivano anche foto di persone in posa.
                  </button>
                )}
                {(
                  <>
                    {photos.length > 0 && (
                      <button onClick={kept ? () => setKept(null) : filterAi} disabled={filtering} className={cn('flex h-10 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-medium', kept ? 'bg-white text-ink' : 'bg-white/8')}>
                        {filtering ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                        {kept ? `Solo nel tuo stile (${kept.size}) · mostra tutte` : 'Mostra solo quelle nel mio stile'}
                      </button>
                    )}
                    {errors.map((e) => (
                      <p key={e} className="text-[13px] text-red-300">
                        {e}
                      </p>
                    ))}
                    {loading ? (
                      <div className="grid place-items-center py-16">
                        <Loader2 className="size-6 animate-spin text-zinc-500" />
                      </div>
                    ) : shown.length === 0 ? (
                      <p className="py-10 text-center text-[14px] text-zinc-400">Nessuna foto trovata qui. Prova con i link sopra.</p>
                    ) : (
                      <div className="columns-2 gap-3">
                        {shown.map((p) => (
                          <div key={p.id} className="mb-3 break-inside-avoid overflow-hidden rounded-2xl bg-zinc-900">
                            <img src={p.thumb} alt={`Foto di ${p.autore}`} loading="lazy" className="w-full" />
                            <div className="space-y-2 p-2.5">
                              <a href={p.pagina} target="_blank" rel="noreferrer" className="block truncate text-[11px] text-zinc-400">
                                {p.autore} · {p.fonte}
                              </a>
                              <button onClick={() => use(p)} disabled={!!using} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-shutter text-[13px] font-semibold text-ink disabled:opacity-50">
                                {using === p.id && <Loader2 className="size-3.5 animate-spin" />}
                                Usa come riferimento
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
