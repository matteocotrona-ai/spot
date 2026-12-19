import { useEffect, useState } from 'react'
import { commonsNear } from '@/services/inspiration'
import { AnimatePresence, motion } from 'framer-motion'
import { Images, Loader2, MapPin, Plus, Sparkles, X } from 'lucide-react'
import { useSpots } from '@/hooks'
import { useApp } from '@/state'
import { proposeSpots, type Candidate } from '@/services/discover'
import { db, uid } from '@/storage/localDb'
import { ACCESSO_LABEL, VARIANTE_LABEL } from '@/data/types'
import { deviceTz } from '@/lib/light'
import { Empty, PrimaryButton, SkeletonGrid, inputCls } from '@/components/ui-kit'

export function DiscoverView() {
  const spots = useSpots()
  const { openInspiration, focusMap, openSpot } = useApp()
  const [citta, setCitta] = useState('')
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState<{ fatto: number; totale: number } | null>(null)
  const [error, setError] = useState('')
  const [list, setList] = useState<Candidate[]>([])
  const [tz, setTz] = useState('')
  const [cityOfList, setCityOfList] = useState('')

  const propose = async () => {
    const c = citta.trim()
    if (!c) return
    setBusy(true)
    setError('')
    try {
      const esistenti = spots.filter((s) => s.citta.toLowerCase() === c.toLowerCase()).map((s) => s.nome)
      setProg(null)
      const r = await proposeSpots(c, esistenti, esistenti.length >= 15 ? 6 : 12, (fatto, totale) => setProg({ fatto, totale }))
      setList(r.candidati)
      setTz(r.timezone)
      setCityOfList(c)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const keep = async (c: Candidate) => {
    const id = uid()
    await db.spots.add({
      id,
      citta: cityOfList,
      nome: c.nome,
      lat: c.lat,
      lng: c.lng,
      accessibilita: c.accessibilita,
      verificato: false,
      candidato: true,
      pianoB: '',
      note: c.luce_migliore ? `Luce migliore: ${c.luce_migliore}` : '',
      timezone: tz || deviceTz(),
      perche: c.perche,
      landmark: c.landmark || undefined,
      hashtag: c.hashtag || undefined,
      query: c.query_ricerca || undefined,
      createdAt: Date.now(),
    })
    setList((l) => l.filter((x) => x !== c))
    return id
  }

  const cities = [...new Set(spots.map((s) => s.citta))]

  return (
    <div className="pt-safe h-full overflow-y-auto pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)]">
      <header className="px-4 pt-3 pb-3">
        <h1 className="font-heading text-[28px] font-bold tracking-tight">Scopri</h1>
        <p className="text-[14px] text-zinc-400">Gemini propone spot adatti al tuo stile. Tieni quelli che ti convincono: finiscono sulla mappa come da verificare.</p>
      </header>
      <div className="space-y-4 px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            propose()
          }}
          className="flex gap-2"
        >
          <input value={citta} onChange={(e) => setCitta(e.target.value)} placeholder="Città, es. Parigi" className={inputCls} list="cities" />
          <datalist id="cities">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <PrimaryButton type="submit" disabled={!citta.trim() || busy} className="shrink-0 px-4">
            {busy ? <Loader2 className="size-4.5 animate-spin" /> : <Sparkles className="size-4.5" />}
            Proponi
          </PrimaryButton>
        </form>
        {busy && (
          <div className="space-y-2">
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              {prog ? (
                <motion.div className="h-full rounded-full bg-shutter" animate={{ width: `${20 + (prog.fatto / Math.max(prog.totale, 1)) * 80}%` }} />
              ) : (
                <div className="progress-indeterminate h-full w-1/3 rounded-full bg-shutter" />
              )}
            </div>
            <p className="tnum text-[13px] text-zinc-400">{prog ? `Verifico le posizioni su OpenStreetMap: ${prog.fatto}/${prog.totale}` : 'Gemini sta scegliendo gli spot…'}</p>
            <SkeletonGrid n={2} />
          </div>
        )}
        {error && <p className="rounded-xl bg-red-500/12 px-3.5 py-3 text-[13px] text-red-300">{error}</p>}

        {list.length === 0 && !busy ? (
          <Empty title="Dove vuoi scattare?" text="Scrivi una città: riceverai una lista di spot con il punto dove mettersi e la luce migliore." />
        ) : (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {list.map((c) => (
                <motion.article key={c.nome} layout exit={{ opacity: 0, x: -60 }} className="rounded-2xl bg-white/5 p-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[16px] leading-tight font-semibold">{c.nome}</h3>
                      <p className="mt-1 text-[13px] leading-snug text-zinc-300">{c.perche}</p>
                    </div>
                    <button aria-label="Scarta" onClick={() => setList((l) => l.filter((x) => x !== c))} className="grid size-9 shrink-0 place-items-center rounded-full bg-white/8 text-zinc-400">
                      <X className="size-4" />
                    </button>
                  </div>
                  <CandidatePreview lat={c.lat} lng={c.lng} keyword={c.landmark || c.nome} />
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
                    <span className="rounded-lg bg-white/6 px-2 py-1 text-zinc-300">{VARIANTE_LABEL[c.variante]}</span>
                    {c.luce_migliore && <span className="rounded-lg bg-white/6 px-2 py-1 text-golden">{c.luce_migliore}</span>}
                    <span className="rounded-lg bg-white/6 px-2 py-1 text-zinc-300">{ACCESSO_LABEL[c.accessibilita]}</span>
                    <span className="flex items-center gap-1 rounded-lg bg-white/6 px-2 py-1 text-zinc-400">
                      <MapPin className="size-3" /> {c.coordFonte === 'osm' ? 'posizione da OpenStreetMap' : 'posizione stimata'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => openInspiration({ nome: c.nome, citta: cityOfList, landmark: c.landmark || c.nome, hashtag: c.hashtag, lat: c.lat, lng: c.lng, query: c.query_ricerca })}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white/8 text-[14px]"
                    >
                      <Images className="size-4" /> Foto
                    </button>
                    <button
                      onClick={async () => {
                        const id = await keep(c)
                        focusMap(c)
                        openSpot(id)
                      }}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-semibold text-ink"
                    >
                      <Plus className="size-4" /> Tieni
                    </button>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  )
}

/** Tre foto del luogo (Wikimedia) per capire subito com'è lo spot */
function CandidatePreview({ lat, lng, keyword }: { lat: number; lng: number; keyword: string }) {
  const [urls, setUrls] = useState<string[] | null>(null)
  useEffect(() => {
    commonsNear(lat, lng, 25, keyword)
      .then((l) => setUrls(l.slice(0, 3).map((p) => p.thumb)))
      .catch(() => setUrls([]))
  }, [lat, lng, keyword])
  if (urls && urls.length === 0) return null
  return (
    <div className="mt-3 grid grid-cols-3 gap-1.5">
      {(urls ?? [0, 1, 2]).map((u, i) => (
        <div key={i} className="aspect-[3/4] overflow-hidden rounded-xl bg-white/5">
          {typeof u === 'string' && <img src={u} alt="" loading="lazy" className="size-full object-cover" />}
        </div>
      ))}
    </div>
  )
}
