import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, MapPin, Sparkles, XCircle } from 'lucide-react'
import { useApp } from '@/state'
import { useSetting, useSpots } from '@/hooks'
import {
  ACCESSO_LABEL,
  LUCE_LABEL,
  POSA_LABEL,
  VARIANTE_LABEL,
  type Accesso,
  type Focale,
  type LatLng,
  type Luce,
  type Posa,
  type Shot,
  type Variante,
} from '@/data/types'
import { compressForStorage } from '@/lib/images'
import { readPhotoMeta, type PhotoMeta } from '@/lib/exif'
import { analyzePhoto, type Analysis } from '@/services/aiAnalyzer'
import { geocode } from '@/services/geocode'
import { db, uid, activeShot } from '@/storage/localDb'
import { distanceM } from '@/lib/maps'
import { deviceTz } from '@/lib/light'
import { cn } from '@/lib/utils'
import { Field, Pill, PrimaryButton, SecondaryButton, inputCls } from '@/components/ui-kit'
import { PinPicker } from '@/components/PinPicker'

const FOCALI: Focale[] = ['0.5x', '1x', '2x', '3x', '5x']

interface Form {
  spotId: string // '' = nuovo
  nome: string
  citta: string
  accessibilita: Accesso
  timezone: string
  variante: Variante
  luce: Luce
  posa: Posa
  focale: Focale
  esposizione: string
  orarioIdeale: string
  posizioneFotografo: string
  posizioneSoggetto: string
  coloriOutfit: string
  capo: string
  fit: string
  grafica: string
  sneakers: string
  checklist: string
  difetti: string[]
  fonteUrl: string
}

const EMPTY: Form = {
  spotId: '',
  nome: '',
  citta: '',
  accessibilita: 'pubblico',
  timezone: deviceTz(),
  variante: 'giorno',
  luce: 'giorno',
  posa: 'spalle',
  focale: '1x',
  esposizione: '0 EV',
  orarioIdeale: '',
  posizioneFotografo: '',
  posizioneSoggetto: '',
  coloriOutfit: '',
  capo: '',
  fit: '',
  grafica: '',
  sneakers: '',
  checklist: '',
  difetti: [],
  fonteUrl: '',
}

export function AddSpotFlow() {
  const { draft, clearDraft, openSpot, setTab } = useApp()
  const spots = useSpots()
  const hasKey = !!useSetting('geminiKey')
  const fileRef = useRef<HTMLInputElement>(null)
  const [img, setImg] = useState<{ blob: Blob; thumb: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState<'' | 'compress' | 'analyze' | 'locate' | 'save'>('')
  const [meta, setMeta] = useState<PhotoMeta>({})
  const [stepDone, setStepDone] = useState(0) // passi completati: 1 compressione, 2 controllo, 3 estrazione, 4 salvataggio
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [pos, setPos] = useState<LatLng | null>(null)
  const [conflict, setConflict] = useState<Shot | null>(null)
  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }))

  // Bozza da Ispirazione o da "Aggiungi foto" nella scheda spot
  useEffect(() => {
    if (!draft) return
    if (draft.spotId) set({ spotId: draft.spotId })
    if (draft.fonteUrl) set({ fonteUrl: draft.fonteUrl })
    if (draft.blob) loadImage(draft.blob)
    clearDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  useEffect(() => () => {
    if (img) URL.revokeObjectURL(img.url)
  }, [img])

  const loadImage = async (file: Blob) => {
    setError('')
    setAnalysis(null)
    setBusy('compress')
    setStepDone(0)
    try {
      // GPS e data vanno letti dall'originale: la compressione li cancella
      const m = await readPhotoMeta(file)
      setMeta(m)
      if (m.gps) {
        setPos(m.gps)
        const near = spots.filter((s) => distanceM(s, m.gps!) < 150).sort((x, y) => distanceM(x, m.gps!) - distanceM(y, m.gps!))[0]
        if (near && !form.spotId) set({ spotId: near.id, nome: near.nome, citta: near.citta })
      }
      const { blob, thumb } = await compressForStorage(file)
      setImg({ blob, thumb, url: URL.createObjectURL(blob) })
      setStepDone(1)
    } catch {
      setError('Non riesco a leggere questa immagine. Prova con un altro file (JPG, PNG o HEIC).')
    } finally {
      setBusy('')
    }
  }

  const analyze = async () => {
    if (!img) return
    setError('')
    setBusy('analyze')
    setStepDone(1)
    try {
      const a = await analyzePhoto(img.blob, meta.gps)
      setStepDone(2)
      setAnalysis(a)
      set({
        nome: form.spotId ? form.nome : a.luogo.nome,
        citta: form.spotId ? form.citta : a.luogo.citta,
        accessibilita: a.luogo.accessibilita,
        timezone: a.luogo.timezone || deviceTz(),
        variante: a.variante,
        luce: a.luce,
        posa: a.posa,
        focale: a.focale,
        esposizione: a.esposizione,
        orarioIdeale: a.orario_ideale,
        posizioneFotografo: a.posizione_fotografo,
        posizioneSoggetto: a.posizione_soggetto,
        coloriOutfit: a.colori_outfit,
        capo: a.outfit.capo,
        fit: a.outfit.fit,
        grafica: a.outfit.grafica,
        sneakers: a.outfit.sneakers,
        checklist: a.checklist_30s.join('\n'),
        difetti: a.difetti,
      })
      if (!form.spotId && a.luogo.nome && !meta.gps) {
        setBusy('locate')
                const byLandmark = () => geocode(`${a.luogo.landmark || a.luogo.nome}, ${a.luogo.citta}`)
        const byTag = () => (a.luogo_scritto ? geocode(a.luogo_scritto) : Promise.resolve(null))
        // monumento riconosciuto con sicurezza: vale lui (il tag spesso è solo la città); altrimenti prima il tag del post
        const p = a.luogo.sicurezza === 'alta' ? ((await byLandmark()) ?? (await byTag())) : ((await byTag()) ?? (await byLandmark()))
        if (p) {
          setPos(p)
          const near = spots.filter((s) => distanceM(s, p) < 300).sort((x, y) => distanceM(x, p) - distanceM(y, p))[0]
          if (near) set({ spotId: near.id })
        }
      }
      setStepDone(3)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  /** Salva la foto come "solo luogo": non occupa i 3 posti Giorno/Notte/Candid */
  const saveLocation = async () => {
    if (!img || !canSave) return
    setBusy('save')
    try {
      const spotId = form.spotId || (await createSpot())
      const imageId = uid()
      await db.images.add({ id: imageId, blob: img.blob, thumb: img.thumb })
      await db.locations.add({ id: uid(), spotId, imageId, createdAt: Date.now() })
      setStepDone(4)
      reset()
      setTab('mappa')
      openSpot(spotId)
    } catch (e) {
      setError(`Salvataggio non riuscito: ${(e as Error).message}`)
    } finally {
      setBusy('')
    }
  }

  const createSpot = async () => {
    const id = uid()
    await db.spots.add({
      id,
      citta: form.citta.trim(),
      nome: form.nome.trim(),
      lat: pos!.lat,
      lng: pos!.lng,
      accessibilita: form.accessibilita,
      verificato: false,
      pianoB: '',
      note: '',
      timezone: form.timezone,
      landmark: analysis?.luogo.landmark || undefined,
      createdAt: Date.now(),
    })
    return id
  }

  const locateManual = async () => {
    if (!form.nome || !form.citta) return
    setBusy('locate')
    const p = await geocode(`${form.nome}, ${form.citta}`)
    setBusy('')
    if (p) setPos(p)
    else setError('Non trovo questo posto su OpenStreetMap: sposta il pin a mano.')
  }

  const existing = spots.find((s) => s.id === form.spotId)
  const citySpots = form.citta ? spots.filter((s) => s.citta.toLowerCase() === form.citta.trim().toLowerCase()) : []
  const nearby = useMemo(() => {
    if (!pos) return citySpots
    return [...spots].filter((s) => distanceM(s, pos) < 2000).sort((a, b) => distanceM(a, pos) - distanceM(b, pos))
  }, [pos, spots, citySpots])

  const canSave = !!(existing || (form.nome.trim() && form.citta.trim() && pos))

  const save = async (mode?: 'replace' | 'archive') => {
    setError('')
    let spotId = form.spotId
    if (spotId && !mode) {
      const old = await activeShot(spotId, form.variante)
      if (old) return setConflict(old)
    }
    setBusy('save')
    try {
      if (!spotId) {
        spotId = uid()
        await db.spots.add({
          id: spotId,
          citta: form.citta.trim(),
          nome: form.nome.trim(),
          lat: pos!.lat,
          lng: pos!.lng,
          accessibilita: form.accessibilita,
          verificato: false,
          pianoB: '',
          note: '',
          timezone: form.timezone,
          landmark: analysis?.luogo.landmark || undefined,
          createdAt: Date.now(),
        })
      }
      if (mode && conflict) {
        if (mode === 'archive') await db.shots.update(conflict.id, { archiviata: true })
        else {
          if (conflict.imageId) await db.images.delete(conflict.imageId)
          await db.shots.delete(conflict.id)
        }
      }
      let imageId: string | undefined
      if (img) {
        imageId = uid()
        await db.images.add({ id: imageId, blob: img.blob, thumb: img.thumb })
      }
      await db.shots.add({
        id: uid(),
        spotId,
        variante: form.variante,
        luce: form.luce,
        posa: form.posa,
        focale: form.focale,
        esposizione: form.esposizione,
        orarioIdeale: form.orarioIdeale,
        posizioneFotografo: form.posizioneFotografo,
        posizioneSoggetto: form.posizioneSoggetto,
        coloriOutfit: form.coloriOutfit,
        outfit: { capo: form.capo, fit: form.fit, grafica: form.grafica, sneakers: form.sneakers },
        checklist: form.checklist.split('\n').map((s) => s.trim()).filter(Boolean),
        difetti: form.difetti,
        imageId,
        fonteUrl: form.fonteUrl || undefined,
        archiviata: false,
        createdAt: Date.now(),
      })
      await db.spots.update(spotId, { candidato: false })
      reset()
      setTab('mappa')
      openSpot(spotId)
    } catch (e) {
      setError(`Salvataggio non riuscito: ${(e as Error).message}`)
    } finally {
      setBusy('')
      setConflict(null)
    }
  }

  const reset = () => {
    setMeta({})
    setStepDone(0)
    setImg(null)
    setAnalysis(null)
    setForm(EMPTY)
    setPos(null)
    setError('')
  }

  return (
    <div className="pt-safe h-full overflow-y-auto pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)]">
      <header className="flex items-end justify-between px-4 pt-3 pb-3">
        <div>
          <h1 className="font-heading text-[28px] font-bold tracking-tight">Aggiungi</h1>
          <p className="text-[14px] text-zinc-400">Carica una foto o uno screenshot: Gemini la controlla e compila la scheda.</p>
        </div>
        {(img || form.nome) && (
          <button onClick={reset} className="shrink-0 text-[14px] text-zinc-400">
            Ricomincia
          </button>
        )}
      </header>

      <div className="space-y-5 px-4">
        <div className="flex gap-4">
          <button onClick={() => fileRef.current?.click()} className="relative aspect-[9/16] w-36 shrink-0 overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10">
            {img ? (
              <img src={img.url} alt="Foto caricata" className="absolute inset-0 size-full object-cover" />
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-[12px] text-zinc-400">
                {busy === 'compress' ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-7 text-zinc-300" />}
                Scegli foto o screenshot
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && loadImage(e.target.files[0])} />
          <div className="flex min-w-0 flex-1 flex-col justify-end gap-2">
            {existing && (
              <p className="text-[13px] text-zinc-400">
                Per lo spot <span className="text-white">{existing.nome}</span>
              </p>
            )}
            <PrimaryButton disabled={!img || !!busy} onClick={analyze}>
              {busy === 'analyze' ? <Loader2 className="size-4.5 animate-spin" /> : <Sparkles className="size-4.5" />}
              {busy === 'analyze' ? 'Analizzo… (fino a 30 s)' : busy === 'locate' ? 'Cerco il luogo…' : 'Analizza con Gemini'}
            </PrimaryButton>
            <p className="text-[12px] text-zinc-500">{hasKey ? 'Se Gemini è occupato riprovo da solo, anche con un modello di riserva.' : 'Senza chiave Gemini puoi compilare la scheda a mano qui sotto.'}</p>
          </div>
        </div>

        {img && (
          <p className={cn('flex items-center gap-1.5 text-[13px]', meta.gps ? 'text-verified' : 'text-zinc-500')}>
            <MapPin className="size-4 shrink-0" />
            {meta.gps
              ? `Posizione esatta dal GPS della foto${meta.scattata ? ` · scattata il ${meta.scattata.toLocaleDateString('it-IT')} alle ${meta.scattata.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : ''}`
              : 'Questa foto non ha la posizione GPS (normale per screenshot e foto dai social): la cerco dal nome del luogo.'}
          </p>
        )}

        {img && (busy || stepDone > 1) && <Stepper done={stepDone} active={busy} />}

        {error && <p className="rounded-xl bg-red-500/12 px-3.5 py-3 text-[13px] text-red-300">{error}</p>}

        <AnimatePresence>
          {analysis && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('rounded-2xl p-4', analysis.accettata ? 'bg-verified/10' : 'bg-red-500/10')}>
              <div className="flex items-center gap-2">
                {analysis.accettata ? <CheckCircle2 className="size-5 text-verified" /> : <XCircle className="size-5 text-red-400" />}
                <p className="text-[15px] font-semibold">{analysis.accettata ? 'Foto accettata' : 'Foto scartata'}</p>
                <span className="ml-auto text-[12px] text-zinc-400">luogo: sicurezza {analysis.luogo.sicurezza}</span>
              </div>
              {analysis.motivi_scarto.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13px] text-zinc-300">
                  {analysis.motivi_scarto.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              )}
              {analysis.avvisi.map((a) => (
                <p key={a} className="mt-2 flex gap-1.5 text-[13px] text-golden">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {a}
                </p>
              ))}
              {!analysis.persona ? (
                <div className="mt-3 space-y-2 rounded-xl bg-white/5 p-3">
                  <p className="text-[13px] text-zinc-200">Nessuna persona nella foto: è uno scatto di solo luogo. Lo salvo a parte (non occupa Giorno/Notte/Candid) e lo trovi in Feed → Solo Luoghi.</p>
                  <button onClick={saveLocation} disabled={!canSave || !!busy} className="h-10 w-full rounded-xl bg-white text-[14px] font-semibold text-ink disabled:opacity-40">
                    Salva come solo luogo
                  </button>
                  {!canSave && <p className="text-[12px] text-zinc-500">Prima scegli lo spot o la posizione qui sotto.</p>}
                </div>
              ) : (
                !analysis.accettata && <p className="mt-2 text-[12px] text-zinc-400">Puoi salvarla comunque se pensi che l’AI abbia sbagliato.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold">Spot</h2>
          {nearby.length > 0 && (
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              <Pill active={!form.spotId} onClick={() => set({ spotId: '' })}>
                Nuovo spot
              </Pill>
              {nearby.map((s) => (
                <Pill key={s.id} active={form.spotId === s.id} onClick={() => set({ spotId: s.id, nome: s.nome, citta: s.citta })}>
                  {s.nome}
                </Pill>
              ))}
            </div>
          )}
          {!existing && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nome">
                  <input value={form.nome} onChange={(e) => set({ nome: e.target.value })} className={inputCls} placeholder="Tower Bridge" />
                </Field>
                <Field label="Città">
                  <input value={form.citta} onChange={(e) => set({ citta: e.target.value })} className={inputCls} placeholder="Londra" />
                </Field>
              </div>
              {citySpots.length >= 20 && (
                <p className="text-[12px] text-golden">
                  {form.citta} ha già <span className="tnum">{citySpots.length}</span> spot: valuta se questo è davvero tra i migliori.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ACCESSO_LABEL) as Accesso[]).map((a) => (
                  <Pill key={a} active={form.accessibilita === a} onClick={() => set({ accessibilita: a })}>
                    {ACCESSO_LABEL[a]}
                  </Pill>
                ))}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] text-zinc-400">{meta.gps ? 'Punto preso dal GPS della foto (puoi spostarlo)' : 'Trascina il pin dove stava il fotografo'}</p>
                  <button onClick={locateManual} disabled={!form.nome || !form.citta || !!busy} className="text-[13px] text-shutter disabled:opacity-40">
                    {busy === 'locate' ? 'Cerco…' : 'Trova sulla mappa'}
                  </button>
                </div>
                {pos ? <PinPicker value={pos} onChange={setPos} /> : <div className="grid h-24 place-items-center rounded-2xl bg-white/5 text-[13px] text-zinc-500">Inserisci nome e città, poi “Trova sulla mappa”</div>}
              </div>
            </>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold">Scatto</h2>
          <div className="flex gap-2">
            {(Object.keys(VARIANTE_LABEL) as Variante[]).map((v) => (
              <Pill key={v} active={form.variante === v} onClick={() => set({ variante: v })}>
                {VARIANTE_LABEL[v]}
              </Pill>
            ))}
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {(Object.keys(LUCE_LABEL) as Luce[]).map((l) => (
              <Pill key={l} active={form.luce === l} onClick={() => set({ luce: l })}>
                {LUCE_LABEL[l]}
              </Pill>
            ))}
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {(Object.keys(POSA_LABEL) as Posa[]).map((p) => (
              <Pill key={p} active={form.posa === p} onClick={() => set({ posa: p })}>
                {POSA_LABEL[p]}
              </Pill>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <Field label="Ottica">
              <div className="flex gap-1.5">
                {FOCALI.map((f) => (
                  <button key={f} onClick={() => set({ focale: f })} className={cn('tnum h-10 flex-1 rounded-xl text-[13px] font-semibold', form.focale === f ? 'bg-shutter text-ink' : 'bg-white/6 text-zinc-300')}>
                    {f}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Esposizione">
              <input value={form.esposizione} onChange={(e) => set({ esposizione: e.target.value })} className={cn(inputCls, 'tnum w-24 py-2')} />
            </Field>
          </div>
          <Field label="Orario ideale">
            <input value={form.orarioIdeale} onChange={(e) => set({ orarioIdeale: e.target.value })} className={inputCls} placeholder="Blue hour, 20 min dopo il tramonto" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Posizione fotografo">
              <textarea rows={2} value={form.posizioneFotografo} onChange={(e) => set({ posizioneFotografo: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Posizione soggetto">
              <textarea rows={2} value={form.posizioneSoggetto} onChange={(e) => set({ posizioneSoggetto: e.target.value })} className={inputCls} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold">Outfit</h2>
          <Field label="Colori consigliati">
            <input value={form.coloriOutfit} onChange={(e) => set({ coloriOutfit: e.target.value })} className={inputCls} placeholder="Bianco o crema, evita il rosso" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Capo">
              <input value={form.capo} onChange={(e) => set({ capo: e.target.value })} className={inputCls} placeholder="Hoodie" />
            </Field>
            <Field label="Fit">
              <input value={form.fit} onChange={(e) => set({ fit: e.target.value })} className={inputCls} placeholder="Oversize" />
            </Field>
            <Field label="Grafica posteriore">
              <input value={form.grafica} onChange={(e) => set({ grafica: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Sneakers">
              <input value={form.sneakers} onChange={(e) => set({ sneakers: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Checklist 30 secondi (una per riga)">
            <textarea rows={4} value={form.checklist} onChange={(e) => set({ checklist: e.target.value })} className={inputCls} />
          </Field>
        </section>

        <PrimaryButton className="w-full" disabled={!canSave || !!busy} onClick={() => save()}>
          {busy === 'save' && <Loader2 className="size-4.5 animate-spin" />} Salva nello spot
        </PrimaryButton>
        {!canSave && <p className="text-center text-[12px] text-zinc-500">Per salvare scegli uno spot esistente, oppure inserisci nome, città e posizione sulla mappa.</p>}
      </div>

      <AnimatePresence>
        {conflict && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[800] grid place-items-end bg-black/60 p-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} className="w-full max-w-md space-y-3 rounded-3xl bg-zinc-900 p-5">
              <p className="text-[17px] font-semibold">Esiste già una foto {VARIANTE_LABEL[form.variante]}</p>
              <p className="text-[14px] text-zinc-400">Ogni spot tiene una sola foto per variante. Cosa faccio con quella attuale?</p>
              <PrimaryButton className="w-full" onClick={() => save('replace')}>
                Sostituisci
              </PrimaryButton>
              <SecondaryButton className="w-full" onClick={() => save('archive')}>
                Archivia la vecchia
              </SecondaryButton>
              <button onClick={() => setConflict(null)} className="h-11 w-full text-[15px] text-zinc-400">
                Annulla
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const STEPS = ['Compressione immagine', 'Controllo qualità', 'Estrazione posa e impostazioni', 'Salvataggio']

/** Avanzamento a passi reali dell'analisi */
function Stepper({ done, active }: { done: number; active: string }) {
  const current = active === 'compress' ? 0 : active === 'analyze' ? 1 : active === 'locate' ? 2 : active === 'save' ? 3 : -1
  const pct = Math.min(100, ((done + (current >= 0 ? 0.5 : 0)) / STEPS.length) * 100)
  return (
    <div className="space-y-2.5 rounded-2xl bg-white/5 p-3.5">
      <div className="h-1 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full rounded-full bg-shutter" animate={{ width: `${pct}%` }} transition={{ duration: 0.4 }} />
      </div>
      <ol className="grid grid-cols-4 gap-1.5">
        {STEPS.map((s, i) => (
          <li key={s} className={cn('text-[11px] leading-tight', i < done ? 'text-verified' : i === current ? 'text-white' : 'text-zinc-500')}>
            {i === current && <Loader2 className="mb-0.5 size-3 animate-spin" />}
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}
