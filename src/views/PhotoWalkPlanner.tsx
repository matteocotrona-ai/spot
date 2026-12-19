import { useMemo, useState } from 'react'
import { Check, Navigation } from 'lucide-react'
import { useActiveShots, useSpots } from '@/hooks'
import { LUCE_LABEL, VARIANTI, VARIANTE_LABEL, type Luce, type Shot, type Spot } from '@/data/types'
import { fmtTime, lightTimes } from '@/lib/light'
import { distanceM, fmtDistance, walkUrl } from '@/lib/maps'
import { cn } from '@/lib/utils'
import { haptic } from '@/hooks'
import { Empty, LightStrip, Pill, PrimaryButton, ShotFrame } from '@/components/ui-kit'
import { useApp } from '@/state'
import { previewOf } from '@/services/preview'

const LUCE_ORDER: Luce[] = ['giorno', 'golden', 'tramonto', 'blue', 'notte']
const MAX = 5

function slotTime(luce: Luce, s: Spot) {
  const t = lightTimes(s.lat, s.lng)
  switch (luce) {
    case 'giorno':
      return 'Pomeriggio'
    case 'golden':
      return fmtTime(t.goldenStart, s.timezone)
    case 'tramonto':
      return fmtTime(t.sunset, s.timezone)
    case 'blue':
      return fmtTime(t.blueStart, s.timezone)
    case 'notte':
      return `dalle ${fmtTime(t.blueEnd, s.timezone)}`
  }
}

export function PhotoWalkPlanner() {
  const spots = useSpots()
  const shots = useActiveShots()
  const { openSpot } = useApp()
  const cities = [...new Set(spots.map((s) => s.citta))].sort()
  const [city, setCity] = useState<string>('')
  const current = city || cities[0] || ''
  const [picked, setPicked] = useState<Record<string, string>>({}) // spotId -> shotId

  const citySpots = spots.filter((s) => s.citta === current)
  const plan = useMemo(() => {
    const items = Object.entries(picked)
      .map(([spotId, shotId]) => ({ spot: spots.find((s) => s.id === spotId), shot: shots.find((s) => s.id === shotId) }))
      .filter((x): x is { spot: Spot; shot: Shot } => !!x.spot && !!x.shot && x.spot.citta === current)
    return items.sort((a, b) => LUCE_ORDER.indexOf(a.shot.luce) - LUCE_ORDER.indexOf(b.shot.luce))
  }, [picked, spots, shots, current])

  const toggle = (s: Spot) => {
    haptic()
    const next = { ...picked }
    if (next[s.id]) delete next[s.id]
    else {
      if (plan.length >= MAX) return
      const first = VARIANTI.map((v) => shots.find((x) => x.spotId === s.id && x.variante === v)).find(Boolean)
      if (!first) return
      next[s.id] = first.id
    }
    setPicked(next)
  }

  return (
    <div className="pt-safe h-full overflow-y-auto pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)]">
      <header className="px-4 pt-3 pb-2">
        <h1 className="font-heading text-[28px] font-bold tracking-tight">Photo Walk</h1>
        <p className="text-[14px] text-zinc-400">Scegli da 3 a 5 spot: li metto in ordine di luce, dal pomeriggio alla notte.</p>
      </header>
      {cities.length === 0 ? (
        <Empty title="Nessuno spot" text="Aggiungi o scopri qualche spot per pianificare un giro." />
      ) : (
        <div className="space-y-5 px-4">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {cities.map((c) => (
              <Pill key={c} active={c === current} onClick={() => (setCity(c), setPicked({}))}>
                {c}
              </Pill>
            ))}
          </div>

          {citySpots[0] && <LightStrip lat={citySpots[0].lat} lng={citySpots[0].lng} timeZone={citySpots[0].timezone} />}

          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
            {citySpots.map((s) => {
              const on = !!picked[s.id]
              const mine = shots.filter((x) => x.spotId === s.id)
              const cover = mine.find((x) => x.imageId) ?? mine[0]
              return (
                <button key={s.id} onClick={() => toggle(s)} disabled={!mine.length} className="w-28 shrink-0 text-left disabled:opacity-40">
                  <ShotFrame imageId={cover?.imageId} previewUrl={previewOf(s)} className={cn('rounded-xl ring-2 transition', on ? 'ring-shutter' : 'ring-transparent')}>
                    {on && (
                      <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-shutter text-ink">
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    )}
                  </ShotFrame>
                  <p className="mt-1.5 line-clamp-2 text-[12px] leading-tight">{s.nome}</p>
                </button>
              )
            })}
          </div>

          {plan.length > 0 && (
            <ol className="relative space-y-3 border-l border-white/10 pl-5">
              {plan.map(({ spot, shot }, i) => {
                const prev = plan[i - 1]
                const opts = shots.filter((x) => x.spotId === spot.id)
                return (
                  <li key={spot.id} className="relative">
                    <span className="tnum absolute top-3 -left-[31px] grid size-5 place-items-center rounded-full bg-white text-[11px] font-bold text-ink">{i + 1}</span>
                    <div className="rounded-2xl bg-white/5 p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <button onClick={() => openSpot(spot.id)} className="text-left text-[15px] font-semibold">
                          {spot.nome}
                        </button>
                        <span className="tnum shrink-0 text-[14px] font-semibold text-shutter">{slotTime(shot.luce, spot)}</span>
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        {LUCE_LABEL[shot.luce]}
                        {prev && ` · ${fmtDistance(distanceM(prev.spot, spot))} dal precedente`}
                      </p>
                      {opts.length > 1 && (
                        <div className="mt-2 flex gap-1.5">
                          {opts.map((o) => (
                            <button key={o.id} onClick={() => setPicked({ ...picked, [spot.id]: o.id })} className={cn('h-7 rounded-full px-2.5 text-[12px]', o.id === shot.id ? 'bg-white text-ink' : 'bg-white/8 text-zinc-300')}>
                              {VARIANTE_LABEL[o.variante]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          <PrimaryButton className="w-full" disabled={plan.length < 2} onClick={() => window.open(walkUrl(plan.map((p) => p.spot.photographerOffset ?? p.spot)), '_blank')}>
            <Navigation className="size-4.5" /> Apri il percorso in Google Maps
          </PrimaryButton>
          <p className="text-center text-[12px] text-zinc-500">
            <span className="tnum">{plan.length}</span>/{MAX} spot scelti{plan.length > 0 && plan.length < 3 && ' · ne servono almeno 3 per un giro completo'}
          </p>
        </div>
      )}
    </div>
  )
}
