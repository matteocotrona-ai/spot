import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Heart, Maximize2, Plus, Trash2, X } from 'lucide-react'
import { useImageUrl } from '@/lib/images'
import { PoseEditor } from './PoseEditor'
import { CONTESTO_LABEL, MOOD_LABEL, POSES, type Contesto, type Mood, type Pose } from '@/data/poses'
import { db } from '@/storage/localDb'
import { unsplashSearch } from '@/services/inspiration'
import { useApp } from '@/state'
import { haptic } from '@/hooks'
import { cn } from '@/lib/utils'
import { Pill, PrimaryButton, SecondaryButton } from './ui-kit'

const exampleCache = new Map<string, string | null>()

function useExample(p: Pose | null) {
  const local = useImageUrl(p?.imageId, 'blob')
  const remote = useRemoteExample(p?.imageId ? null : p)
  return p?.imageId ? (local ?? undefined) : remote
}

function useRemoteExample(p: Pose | null) {
  const [url, setUrl] = useState<string | null | undefined>(p ? exampleCache.get(p.id) : undefined)
  useEffect(() => {
    if (!p) return
    if (exampleCache.has(p.id)) return setUrl(exampleCache.get(p.id))
    unsplashSearch(p.query)
      .then((l) => {
        exampleCache.set(p.id, l[0]?.thumb ?? null)
        setUrl(l[0]?.thumb ?? null)
      })
      .catch(() => setUrl(null))
  }, [p])
  return url
}

export function useFavoritePoses() {
  return new Set(useLiveQuery(() => db.favorites.where({ kind: 'pose' }).primaryKeys(), []) ?? [])
}

export async function toggleFavorite(id: string, kind: 'pose' | 'photo', data = '', tab?: 'persone' | 'luoghi' | 'pose') {
  haptic()
  if (await db.favorites.get(id)) await db.favorites.delete(id)
  else await db.favorites.put({ id, kind, data, tab, createdAt: Date.now() })
}

function PoseCard({ p, fav, onOpen }: { p: Pose; fav: boolean; onOpen: () => void }) {
  const url = useExample(p)
  return (
    <button onClick={onOpen} className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl bg-zinc-900 text-left active:scale-[0.98]">
      {url ? (
        <img src={url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : url === null ? (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_80%_at_50%_100%,#27272a,#09090b)]">
          <div className="h-20 w-7 rounded-full border border-dashed border-white/20" />
        </div>
      ) : (
        <div className="absolute inset-0 animate-pulse bg-white/5" />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 pt-12">
        <p className="text-[14px] leading-tight font-semibold">{p.nome}</p>
        <p className="mt-0.5 text-[11px] text-zinc-300">{p.citta ? p.citta : [p.focale, p.distanza].filter(Boolean).join(' · ')}</p>
      </div>
      {fav && <Heart className="absolute top-2.5 right-2.5 size-5 fill-shutter text-shutter" />}
    </button>
  )
}

/** Pose Universali: pose da fare ovunque, filtrabili per contesto e mood */
export const OVUNQUE = '__ovunque'

export function PoseLibrary({ city, cities }: { city: string | null; cities: string[] }) {
  const custom = useLiveQuery(() => db.poses.orderBy('id').toArray(), []) ?? []
  const [editor, setEditor] = useState(false)
  const [contesto, setContesto] = useState<Contesto | null>(null)
  const [mood, setMood] = useState<Mood | null>(null)
  const [soloPreferiti, setSoloPreferiti] = useState(false)
  const [open, setOpen] = useState<Pose | null>(null)
  const favs = useFavoritePoses()
  const all = [...custom.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)), ...POSES]
  const byCity = all.filter((p) => (city === null ? true : city === OVUNQUE ? !p.citta : p.citta === city))
  const list = byCity.filter((p) => (!contesto || p.contesto.includes(contesto)) && (!mood || p.mood.includes(mood)) && (!soloPreferiti || favs.has(p.id)))

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-[20px] font-bold">{city && city !== OVUNQUE ? `Pose a ${city}` : 'Pose universali'}</h2>
          <p className="text-[13px] text-zinc-400">{city && city !== OVUNQUE ? 'Le pose che hai creato per questa città.' : 'Da fare ovunque: un muro, un marciapiede, una ringhiera.'}</p>
        </div>
        <button onClick={() => setEditor(true)} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-ink">
          <Plus className="size-4" /> Nuova posa
        </button>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <Pill active={soloPreferiti} onClick={() => setSoloPreferiti((v) => !v)}>
          <Heart className={cn('inline size-3.5', soloPreferiti && 'fill-current')} /> Preferite
        </Pill>
        {(Object.keys(CONTESTO_LABEL) as Contesto[]).map((c) => (
          <Pill key={c} active={contesto === c} onClick={() => setContesto(contesto === c ? null : c)}>
            {CONTESTO_LABEL[c]}
          </Pill>
        ))}
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(Object.keys(MOOD_LABEL) as Mood[]).map((m) => (
          <Pill key={m} active={mood === m} onClick={() => setMood(mood === m ? null : m)}>
            {MOOD_LABEL[m]}
          </Pill>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-zinc-500">{city && city !== OVUNQUE && byCity.length === 0 ? `Non hai ancora pose per ${city}. Tocca “Nuova posa” per crearne una.` : 'Nessuna posa con questi filtri.'}</p>
      ) : (
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4">
          {list.map((p) => (
            <div key={p.id} className="w-36 shrink-0 snap-start">
              <PoseCard p={p} fav={favs.has(p.id)} onOpen={() => setOpen(p)} />
            </div>
          ))}
        </div>
      )}
      <PoseSheet pose={open} fav={!!open && favs.has(open.id)} onClose={() => setOpen(null)} />
      <PoseEditor open={editor} onClose={() => setEditor(false)} cities={cities} defaultCity={city && city !== OVUNQUE ? city : undefined} />
    </section>
  )
}

function PoseSheet({ pose, fav, onClose }: { pose: Pose | null; fav: boolean; onClose: () => void }) {
  const url = useExample(pose)
  const { openReference } = useApp()
  const [checked, setChecked] = useState<Set<number>>(new Set())
  useEffect(() => setChecked(new Set()), [pose])
  return (
    <Drawer.Root open={!!pose} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[600] bg-black/50" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[600] mx-auto flex max-h-[94dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          {pose && (
            <>
              <div className="flex items-start gap-3 px-5 pt-3 pb-3">
                <div className="min-w-0 flex-1">
                  <Drawer.Title className="font-heading text-[22px] leading-tight font-bold">{pose.nome}</Drawer.Title>
                  <Drawer.Description className="text-[13px] text-zinc-400">{[pose.citta ?? '', ...pose.contesto.map((c) => CONTESTO_LABEL[c]), ...pose.mood.map((m) => MOOD_LABEL[m])].filter(Boolean).join(' · ')}</Drawer.Description>
                </div>
                {pose.custom && (
                  <button
                    aria-label="Elimina posa"
                    onClick={async () => {
                      if (!confirm(`Eliminare la posa "${pose.nome}"?`)) return
                      if (pose.imageId) await db.images.delete(pose.imageId)
                      await db.poses.delete(pose.id)
                      await db.favorites.delete(pose.id)
                      onClose()
                    }}
                    className="grid size-9 place-items-center rounded-full bg-white/8 text-red-400"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
                <button aria-label="Chiudi" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-white/8">
                  <X className="size-4.5" />
                </button>
              </div>
              <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 pb-4">
                <div className="flex gap-4">
                  <div className="relative aspect-[9/16] w-32 shrink-0 overflow-hidden rounded-2xl bg-zinc-900">
                    {url ? <img src={url} alt="" className="absolute inset-0 size-full object-cover" /> : <div className="absolute inset-0 grid place-items-center p-2 text-center text-[11px] text-zinc-500">{url === null ? 'Aggiungi la chiave Unsplash per la foto d’esempio' : ''}</div>}
                  </div>
                  <div className="grid flex-1 content-start gap-2">
                    <Stat label="Distanza" value={pose.distanza} />
                    <Stat label="Altezza camera" value={pose.altezzaCamera} />
                    <Stat label="Ottica" value={pose.focale} />
                  </div>
                </div>
                {(
                  [
                    ['Piedi', pose.piedi],
                    ['Bacino', pose.bacino],
                    ['Braccia', pose.braccia],
                    ['Testa', pose.testa],
                  ] as const
                ).map(([l, v]) => (
                  <div key={l}>
                    <p className="text-[12px] text-zinc-400">{l}</p>
                    <p className="text-[14px] leading-snug">{v}</p>
                  </div>
                ))}
                <div>
                  <p className="mb-2 text-[12px] text-zinc-400">Checklist 30 secondi</p>
                  <div className="space-y-1.5">
                    {pose.checklist.map((c, i) => {
                      const on = checked.has(i)
                      return (
                        <button
                          key={c}
                          onClick={() => {
                            haptic()
                            const n = new Set(checked)
                            if (on) n.delete(i)
                            else n.add(i)
                            setChecked(n)
                          }}
                          className="flex w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-left text-[14px]"
                        >
                          <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border', on ? 'border-verified bg-verified text-ink' : 'border-white/25')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                          <span className={cn(on && 'text-zinc-500 line-through')}>{c}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
              <div className="pb-safe grid grid-cols-2 gap-2 border-t border-white/6 px-4 pt-3 pb-3">
                <SecondaryButton onClick={() => toggleFavorite(pose.id, 'pose')}>
                  <Heart className={cn('size-4.5', fav && 'fill-shutter text-shutter')} /> {fav ? 'Salvata' : 'Preferita'}
                </SecondaryButton>
                <PrimaryButton
                  disabled={!url}
                  onClick={() => openReference({ url: url ?? undefined, titolo: pose.nome, grande: pose.focale, sotto: `${pose.distanza} · camera ${pose.altezzaCamera.toLowerCase()}`, righe: [`Piedi: ${pose.piedi}`, `Braccia: ${pose.braccia}`, `Testa: ${pose.testa}`] })}
                >
                  <Maximize2 className="size-4.5" /> Riferimento
                </PrimaryButton>
              </div>
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 px-3 py-2">
      <p className="text-[11px] text-zinc-400">{label}</p>
      <p className="text-[14px] leading-tight font-semibold">{value}</p>
    </div>
  )
}
