import { useRef, useState } from 'react'
import { Drawer } from 'vaul'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { CONTESTO_LABEL, MOOD_LABEL, type Contesto, type Mood } from '@/data/poses'
import { db, uid } from '@/storage/localDb'
import { compressForStorage } from '@/lib/images'
import { Field, Pill, PrimaryButton, inputCls } from './ui-kit'

const EMPTY = { nome: '', citta: '', piedi: '', bacino: '', braccia: '', testa: '', distanza: '', altezzaCamera: '', focale: '1x', checklist: '' }

/** Crea una posa tua, collegata a una città o valida ovunque */
export function PoseEditor({ open, onClose, cities, defaultCity }: { open: boolean; onClose: () => void; cities: string[]; defaultCity?: string }) {
  const [f, setF] = useState({ ...EMPTY, citta: defaultCity ?? '' })
  const [contesto, setContesto] = useState<Contesto[]>([])
  const [mood, setMood] = useState<Mood[]>([])
  const [img, setImg] = useState<{ blob: Blob; thumb: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const reset = () => {
    setF({ ...EMPTY, citta: defaultCity ?? '' })
    setContesto([])
    setMood([])
    setImg(null)
  }

  const save = async () => {
    setBusy(true)
    try {
      let imageId: string | undefined
      if (img) {
        imageId = uid()
        await db.images.add({ id: imageId, blob: img.blob, thumb: img.thumb })
      }
      await db.poses.add({
        id: `my-${uid()}`,
        custom: true,
        nome: f.nome.trim(),
        citta: f.citta.trim() || undefined,
        contesto,
        mood,
        piedi: f.piedi,
        bacino: f.bacino,
        braccia: f.braccia,
        testa: f.testa,
        distanza: f.distanza,
        altezzaCamera: f.altezzaCamera,
        focale: f.focale,
        checklist: f.checklist.split('\n').map((s) => s.trim()).filter(Boolean),
        query: `${f.nome} ${f.citta} pose street style`,
        imageId,
        createdAt: Date.now(),
      })
      reset()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[600] bg-black/50" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[600] mx-auto flex max-h-[94dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <Drawer.Title className="font-heading text-[22px] font-bold">Nuova posa</Drawer.Title>
            <Drawer.Description className="sr-only">Crea una posa tua</Drawer.Description>
            <button aria-label="Chiudi" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-white/8">
              <X className="size-4.5" />
            </button>
          </div>
          <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 pb-4">
            <div className="flex gap-4">
              <button onClick={() => file.current?.click()} className="relative aspect-[9/16] w-28 shrink-0 overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10">
                {img ? <img src={img.url} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center text-[11px] text-zinc-400"><ImagePlus className="size-6 text-zinc-300" />Foto d’esempio</span>}
              </button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const fl = e.target.files?.[0]
                  if (!fl) return
                  const { blob, thumb } = await compressForStorage(fl)
                  setImg({ blob, thumb, url: URL.createObjectURL(blob) })
                }}
              />
              <div className="flex-1 space-y-3">
                <Field label="Nome">
                  <input value={f.nome} onChange={(e) => set({ nome: e.target.value })} className={inputCls} placeholder="Seduto sul muretto del lungomare" />
                </Field>
                <Field label="Città (vuoto = ovunque)">
                  <input value={f.citta} onChange={(e) => set({ citta: e.target.value })} className={inputCls} list="pose-cities" placeholder="Taranto" />
                  <datalist id="pose-cities">
                    {cities.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </Field>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CONTESTO_LABEL) as Contesto[]).map((c) => (
                <Pill key={c} active={contesto.includes(c)} onClick={() => setContesto(toggle(contesto, c))}>
                  {CONTESTO_LABEL[c]}
                </Pill>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(MOOD_LABEL) as Mood[]).map((m) => (
                <Pill key={m} active={mood.includes(m)} onClick={() => setMood(toggle(mood, m))}>
                  {MOOD_LABEL[m]}
                </Pill>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['piedi', 'Piedi'],
                  ['bacino', 'Bacino'],
                  ['braccia', 'Braccia'],
                  ['testa', 'Testa'],
                  ['distanza', 'Distanza fotografo'],
                  ['altezzaCamera', 'Altezza camera'],
                ] as const
              ).map(([k, l]) => (
                <Field key={k} label={l}>
                  <input value={f[k]} onChange={(e) => set({ [k]: e.target.value })} className={inputCls} />
                </Field>
              ))}
            </div>
            <Field label="Ottica">
              <div className="flex gap-1.5">
                {['0.5x', '1x', '2x', '3x'].map((o) => (
                  <button key={o} onClick={() => set({ focale: o })} className={`tnum h-10 flex-1 rounded-xl text-[13px] font-semibold ${f.focale === o ? 'bg-shutter text-ink' : 'bg-white/6 text-zinc-300'}`}>
                    {o}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Checklist 30 secondi (una per riga)">
              <textarea rows={3} value={f.checklist} onChange={(e) => set({ checklist: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="pb-safe border-t border-white/6 px-4 pt-3 pb-3">
            <PrimaryButton className="w-full" disabled={!f.nome.trim() || busy} onClick={save}>
              {busy && <Loader2 className="size-4.5 animate-spin" />} Salva posa
            </PrimaryButton>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
