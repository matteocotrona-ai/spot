import { useEffect, useRef, useState } from 'react'
import { Drawer } from 'vaul'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Images, Maximize2, Navigation, Plus, Trash2, X } from 'lucide-react'
import { ACCESSO_LABEL, LUCE_LABEL, POSA_LABEL, VARIANTI, VARIANTE_LABEL, statoSpot, type Variante } from '@/data/types'
import { db, deleteSpot, getSetting } from '@/storage/localDb'
import { useApp } from '@/state'
import { navUrl, isIOS, type Navigatore } from '@/lib/maps'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { haptic } from '@/hooks'
import { previewLabel, previewOf, useSpotPreview } from '@/services/preview'
import { LightStrip, Pill, PrimaryButton, SecondaryButton, ShotFrame, StatusBadge, inputCls } from './ui-kit'

export function SpotModal() {
  const { spotId, openSpot, openReference, openInspiration, startAdd } = useApp()
  const spot = useLiveQuery(() => (spotId ? db.spots.get(spotId) : undefined), [spotId])
  const locations = useLiveQuery(() => (spotId ? db.locations.where({ spotId }).toArray() : []), [spotId]) ?? []
  const shots = useLiveQuery(() => (spotId ? db.shots.where({ spotId }).filter((s) => !s.archiviata).toArray() : []), [spotId]) ?? []
  const [variante, setVariante] = useState<Variante>('giorno')
  const [checked, setChecked] = useState<Set<number>>(new Set())
  const scroller = useRef<HTMLDivElement>(null)
  useSpotPreview(spot)

  useEffect(() => {
    if (!spotId) return
    setChecked(new Set())
    db.shots.where({ spotId }).filter((s) => !s.archiviata).toArray().then((list) => {
      const first = VARIANTI.find((v) => list.some((s) => s.variante === v)) ?? 'giorno'
      setVariante(first)
      requestAnimationFrame(() => scrollTo(first, false))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotId])

  const scrollTo = (v: Variante, smooth = true) => {
    const el = scroller.current
    if (!el) return
    const i = VARIANTI.indexOf(v)
    el.scrollTo({ left: (el.children[i] as HTMLElement)?.offsetLeft - 16, behavior: smooth ? 'smooth' : 'auto' })
  }

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    const w = (el.children[0] as HTMLElement)?.offsetWidth + 12
    const v = VARIANTI[Math.round(el.scrollLeft / w)]
    if (v && v !== variante) {
      setVariante(v)
      setChecked(new Set())
    }
  }

  const go = async () => {
    if (!spot) return
    const pref = (await getSetting('navigatore')) as Navigatore
    const target = spot.photographerOffset ?? spot
    window.open(navUrl(target, pref || (isIOS() ? 'apple' : 'google')), '_blank')
  }

  const shot = shots.find((s) => s.variante === variante)

  return (
    <Drawer.Root open={!!spotId} onOpenChange={(o) => !o && openSpot(null)}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[600] bg-black/50" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[600] mx-auto flex max-h-[94dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          {spot && (
            <>
              <div className="flex items-start gap-3 px-5 pt-3 pb-3">
                <div className="min-w-0 flex-1">
                  <Drawer.Title className="font-heading text-[22px] leading-tight font-bold tracking-tight">{spot.nome}</Drawer.Title>
                  <Drawer.Description className="mt-0.5 text-[13px] text-zinc-400">
                    {spot.citta} · {ACCESSO_LABEL[spot.accessibilita]}
                  </Drawer.Description>
                </div>
                <StatusBadge stato={statoSpot(spot)} />
                <button aria-label="Chiudi" onClick={() => openSpot(null)} className="grid size-9 shrink-0 place-items-center rounded-full bg-white/8">
                  <X className="size-4.5" />
                </button>
              </div>

              <div className="no-scrollbar flex-1 overflow-y-auto pb-4">
                <div ref={scroller} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4">
                  {VARIANTI.map((v) => {
                    const s = shots.find((x) => x.variante === v)
                    return (
                      <div key={v} className="w-[62%] shrink-0 snap-center">
                        <ShotFrame imageId={s?.imageId} previewUrl={previewOf(spot)} previewLabel={previewLabel(spot)} label={`${spot.nome} – ${VARIANTE_LABEL[v]}`}>
                          {s ? (
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
                              <p className="tnum text-[13px] font-semibold text-white">
                                {s.focale} <span className="text-zinc-400">·</span> {s.esposizione || '0 EV'}
                              </p>
                              <p className="text-[11px] text-zinc-300">{LUCE_LABEL[s.luce]}</p>
                            </div>
                          ) : (
                            <button onClick={() => startAdd({ spotId: spot.id })} className="absolute inset-0 grid place-items-center">
                              <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-2 text-[13px] backdrop-blur">
                                <Plus className="size-4" /> Foto {VARIANTE_LABEL[v]}
                              </span>
                            </button>
                          )}
                        </ShotFrame>
                      </div>
                    )
                  })}
                  <div className="w-1 shrink-0" />
                </div>

                <div className="mt-3 flex justify-center gap-2 px-4">
                  {VARIANTI.map((v) => (
                    <Pill key={v} active={variante === v} onClick={() => (setVariante(v), scrollTo(v))} className={cn(!shots.some((s) => s.variante === v) && variante !== v && 'opacity-50')}>
                      {VARIANTE_LABEL[v]}
                    </Pill>
                  ))}
                </div>

                {locations.length > 0 && (
                  <div className="mt-4 px-5">
                    <p className="mb-2 text-[12px] text-zinc-400">Foto del luogo (senza persona)</p>
                    <div className="no-scrollbar flex gap-2 overflow-x-auto">
                      {locations.map((l) => (
                        <ShotFrame key={l.id} imageId={l.imageId} className="w-20 shrink-0 rounded-xl" />
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 space-y-5 px-5">
                  {shot ? (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <Stat label="Ottica" value={shot.focale} />
                        <Stat label="Esposizione" value={shot.esposizione || '0 EV'} />
                        <Stat label="Posa" value={POSA_LABEL[shot.posa]} />
                      </div>
                      <Row label="Quando">{shot.orarioIdeale}</Row>
                      <div className="grid grid-cols-2 gap-3">
                        <Row label="Fotografo">{shot.posizioneFotografo}</Row>
                        <Row label="Soggetto">{shot.posizioneSoggetto}</Row>
                      </div>
                      <Row label="Colori outfit">{shot.coloriOutfit}</Row>
                      {(shot.outfit.capo || shot.outfit.grafica) && (
                        <div className="flex flex-wrap gap-1.5">
                          {[shot.outfit.capo, shot.outfit.fit, shot.outfit.grafica && `Grafica: ${shot.outfit.grafica}`, shot.outfit.sneakers && `Sneakers: ${shot.outfit.sneakers}`]
                            .filter(Boolean)
                            .map((t) => (
                              <span key={t as string} className="rounded-lg bg-white/6 px-2.5 py-1 text-[12px] text-zinc-300">
                                {t}
                              </span>
                            ))}
                        </div>
                      )}
                      {shot.checklist.length > 0 && (
                        <div>
                          <p className="mb-2 text-[12px] text-zinc-400">Checklist 30 secondi</p>
                          <div className="space-y-1.5">
                            {shot.checklist.map((c, i) => {
                              const on = checked.has(i)
                              return (
                                <button
                                  key={i}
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
                      )}
                    </>
                  ) : (
                    <p className="text-[14px] text-zinc-400">Nessuna foto per la variante {VARIANTE_LABEL[variante]}. Aggiungine una con il pulsante sulla foto.</p>
                  )}

                  <div>
                    <p className="mb-2 text-[12px] text-zinc-400">Luce di oggi qui (ora locale dello spot)</p>
                    <LightStrip lat={spot.lat} lng={spot.lng} timeZone={spot.timezone} />
                  </div>

                  {spot.pianoB && <Row label="Piano B anti-folla">{spot.pianoB}</Row>}

                  <label className="block">
                    <span className="mb-1.5 block text-[12px] text-zinc-400">Note personali</span>
                    <textarea defaultValue={spot.note} key={spot.id} onBlur={(e) => db.spots.update(spot.id, { note: e.target.value })} rows={2} className={inputCls} placeholder="Orari di chiusura, folla, cosa portare…" />
                  </label>

                  <div className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-3">
                    <div>
                      <p className="text-[14px] font-medium">Verificato dal vivo</p>
                      <p className="text-[12px] text-zinc-400">Attivalo quando hai scattato qui</p>
                    </div>
                    <Switch checked={spot.verificato} onCheckedChange={(v: boolean) => db.spots.update(spot.id, { verificato: v, candidato: false })} />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => openInspiration({ spotId: spot.id, nome: spot.nome, citta: spot.citta, landmark: spot.landmark || spot.nome, hashtag: spot.hashtag, lat: spot.lat, lng: spot.lng, query: spot.query || '' })} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white/6 text-[14px]">
                      <Images className="size-4" /> Ispirazione
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`Eliminare "${spot.nome}" con tutte le sue foto? Non si può annullare.`)) return
                        openSpot(null)
                        await deleteSpot(spot.id)
                      }}
                      className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white/6 text-[14px] text-red-400"
                    >
                      <Trash2 className="size-4" /> Elimina spot
                    </button>
                  </div>
                </div>
              </div>

              <div className="pb-safe grid grid-cols-[1fr_auto] gap-2 border-t border-white/6 bg-zinc-950 px-4 pt-3 pb-3">
                <PrimaryButton onClick={go}>
                  <Navigation className="size-4.5" /> Portami lì
                </PrimaryButton>
                <SecondaryButton disabled={!shot?.imageId} onClick={() => shot && openReference({ imageId: shot.imageId, titolo: spot.nome, grande: shot.focale, sotto: `${shot.esposizione || '0 EV'} · ${LUCE_LABEL[shot.luce]}`, righe: [shot.posizioneFotografo, shot.posizioneSoggetto].filter(Boolean) })}>
                  <Maximize2 className="size-4.5" /> Riferimento
                </SecondaryButton>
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
    <div className="rounded-xl bg-white/5 px-3 py-2.5">
      <p className="text-[11px] text-zinc-400">{label}</p>
      <p className="tnum mt-0.5 text-[16px] font-semibold">{value}</p>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (!children) return null
  return (
    <div>
      <p className="text-[12px] text-zinc-400">{label}</p>
      <p className="mt-0.5 text-[14px] leading-snug text-zinc-100">{children}</p>
    </div>
  )
}
