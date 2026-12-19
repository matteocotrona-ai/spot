import { useCallback, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { Heart, Settings } from 'lucide-react'
import { useActiveShots, useSpots, useSetting } from '@/hooks'
import { useApp } from '@/state'
import { db } from '@/storage/localDb'
import { feedPage, type FeedTab } from '@/services/feed'
import type { InspoPhoto } from '@/services/inspiration'
import { useInfinite } from '@/lib/useInfinite'
import { useImageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'
import { haptic } from '@/hooks'
import { SpotCard } from '@/components/SpotCard'
import { OVUNQUE, PoseLibrary } from '@/components/PoseLibrary'
import { PhotoSheet } from '@/components/PhotoSheet'
import { Pill, SkeletonGrid, TopProgress } from '@/components/ui-kit'
import { BackupReminder } from '@/components/SettingsSheet'

const TABS: { id: FeedTab; label: string }[] = [
  { id: 'persone', label: 'Luoghi + Persone' },
  { id: 'luoghi', label: 'Solo Luoghi' },
  { id: 'pose', label: 'Solo Pose' },
]

export function FeedView() {
  const spots = useSpots()
  const shots = useActiveShots()
  const { setSettingsOpen, tab: appTab } = useApp()
  const unsplashKey = useSetting('unsplashKey')
  const [tab, setTab] = useState<FeedTab>('persone')
  const [city, setCity] = useState<string | null>(null)
  const [open, setOpen] = useState<InspoPhoto | null>(null)
  const poseCities = useLiveQuery(async () => (await db.poses.toArray()).map((p) => p.citta).filter(Boolean) as string[], []) ?? []
  const cities = useMemo(() => [...new Set([...spots.map((s) => s.citta), ...(tab === 'pose' ? poseCities : [])])].sort(), [spots, poseCities, tab])
  // "Ovunque" vale solo per le pose
  const effCity = city === OVUNQUE && tab !== 'pose' ? null : city
  const spotsKey = spots.map((s) => s.id).join()

  const fetchPage = useCallback((n: number) => feedPage(tab, n, spots, effCity === OVUNQUE ? null : effCity), [tab, effCity, spotsKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const needsKey = tab !== 'luoghi' && !unsplashKey
  const feed = useInfinite(fetchPage, [tab, effCity, spotsKey, unsplashKey], appTab === 'feed' && !needsKey)

  const favs = useLiveQuery(() => db.favorites.where({ kind: 'photo' }).filter((f) => f.tab === tab).reverse().sortBy('createdAt'), [tab]) ?? []
  const localSpots = spots.filter((s) => !effCity || s.citta === effCity)
  const locations = useLiveQuery(() => db.locations.toArray(), []) ?? []
  const localLocations = locations.filter((l) => !effCity || spots.find((s) => s.id === l.spotId)?.citta === effCity)
  const firstLoad = feed.loading && feed.items.length === 0

  return (
    <div className="pt-safe h-full overflow-y-auto pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+16px)]">
      <header className="sticky top-0 z-10 space-y-3 bg-ink/85 px-4 pt-3 pb-2 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-[28px] font-bold tracking-tight">Feed</h1>
          <button aria-label="Impostazioni" onClick={() => setSettingsOpen(true)} className="grid size-11 place-items-center rounded-full bg-white/8">
            <Settings className="size-5" />
          </button>
        </div>
        <div className="relative grid grid-cols-3 rounded-xl bg-white/6 p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => (haptic(), setTab(t.id))} className={cn('relative z-10 h-10 rounded-lg text-[13px] font-semibold transition-colors', tab === t.id ? 'text-ink' : 'text-zinc-400')}>
              {tab === t.id && <motion.span layoutId="feed-tab" className="absolute inset-0 -z-10 rounded-lg bg-white" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              {t.label}
            </button>
          ))}
        </div>
        {(cities.length > 0 || tab === 'pose') && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            <Pill active={!effCity} onClick={() => setCity(null)}>
              Tutte
            </Pill>
            {tab === 'pose' && (
              <Pill active={effCity === OVUNQUE} onClick={() => setCity(effCity === OVUNQUE ? null : OVUNQUE)}>
                Ovunque
              </Pill>
            )}
            {cities.map((c) => (
              <Pill key={c} active={effCity === c} onClick={() => setCity(effCity === c ? null : c)}>
                {c}
              </Pill>
            ))}
          </div>
        )}
        <TopProgress active={feed.loading} />
      </header>

      <div className="space-y-6 px-4">
        <BackupReminder />

        {tab === 'pose' && <PoseLibrary city={effCity} cities={cities} />}

        {tab === 'persone' && localSpots.length > 0 && (
          <Section title="I tuoi spot">
            <div className="grid grid-cols-2 gap-3">
              {localSpots.map((s) => (
                <SpotCard key={s.id} spot={s} shots={shots} />
              ))}
            </div>
          </Section>
        )}

        {tab === 'luoghi' && localLocations.length > 0 && (
          <Section title="I tuoi luoghi">
            <div className="grid grid-cols-2 gap-3">
              {localLocations.map((l) => (
                <LocalTile key={l.id} imageId={l.imageId} label={spots.find((s) => s.id === l.spotId)?.nome ?? ''} />
              ))}
            </div>
          </Section>
        )}

        {favs.length > 0 && (
          <Section title="Salvate">
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
              {favs.map((f) => {
                const p = JSON.parse(f.data) as InspoPhoto
                return (
                  <button key={f.id} onClick={() => setOpen(p)} className="relative aspect-[9/16] w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                    <img src={p.thumb} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                    <Heart className="absolute top-2 right-2 size-4 fill-shutter text-shutter" />
                  </button>
                )
              })}
            </div>
          </Section>
        )}

        <Section title={tab === 'persone' ? 'Idee: persone in posa nei luoghi' : tab === 'luoghi' ? 'Idee: inquadrature senza soggetto' : 'Idee: pose e stile'}>
          {needsKey ? (
            <button onClick={() => setSettingsOpen(true)} className="w-full rounded-2xl bg-white/5 p-4 text-left text-[14px] text-zinc-300">
              Per le foto di persone in posa serve la chiave Unsplash (gratuita). Tocca per aggiungerla in Impostazioni.
            </button>
          ) : (
            <>
              {firstLoad ? (
                <SkeletonGrid n={6} />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {feed.items.map((p) => (
                    <button key={p.id} onClick={() => setOpen(p)} className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-zinc-900 active:scale-[0.98]">
                      <img src={p.thumb} alt={`Foto di ${p.autore}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2.5 pt-6 pb-2 text-left text-[11px] text-zinc-300">{p.autore}</span>
                    </button>
                  ))}
                  {feed.loading && <SkeletonGrid n={2} />}
                </div>
              )}
              {feed.error && (
                <div className="mt-3 rounded-xl bg-red-500/10 p-3 text-[13px] text-red-300">
                  {feed.error}{' '}
                  <button onClick={feed.retry} className="font-semibold underline">
                    Riprova
                  </button>
                </div>
              )}
              {feed.done && <p className="py-6 text-center text-[13px] text-zinc-500">Per ora non ci sono altre idee qui. Prova un’altra città.</p>}
              <div ref={feed.sentinel} className="h-px" />
              {feed.loading && feed.items.length > 0 && <TopProgress active className="mt-4" />}
            </>
          )}
        </Section>
      </div>

      <PhotoSheet photo={open} tab={tab} onClose={() => setOpen(null)} />
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-semibold text-zinc-200">{title}</h2>
      {children}
    </section>
  )
}

function LocalTile({ imageId, label }: { imageId: string; label: string }) {
  const url = useImageUrl(imageId)
  return (
    <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-zinc-900">
      {url && <img src={url} alt={label} className="absolute inset-0 size-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 pt-6 pb-2 text-[12px] font-medium">{label}</span>
    </div>
  )
}
