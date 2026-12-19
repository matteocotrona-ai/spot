import { useEffect, useRef, useState } from 'react'
import { Drawer } from 'vaul'
import { Download, ExternalLink, Upload, X } from 'lucide-react'
import { useApp } from '@/state'
import { useSetting } from '@/hooks'
import { db, getSetting, requestPersistence, setSetting } from '@/storage/localDb'
import { downloadBlob, exportZip, importZip } from '@/storage/backup'
import { DEFAULT_MODEL, verifyKey } from '@/services/gemini'
import { Field, Pill, PrimaryButton, inputCls } from './ui-kit'

export function SettingsSheet() {
  const { settingsOpen, setSettingsOpen } = useApp()
  return (
    <Drawer.Root open={settingsOpen} onOpenChange={setSettingsOpen}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[600] bg-black/50" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[600] mx-auto flex max-h-[94dvh] max-w-md flex-col rounded-t-[28px] border-t border-white/8 bg-zinc-950 outline-none">
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <Drawer.Title className="font-heading text-[22px] font-bold">Impostazioni</Drawer.Title>
            <Drawer.Description className="sr-only">Chiavi dei servizi, navigatore e backup</Drawer.Description>
            <button aria-label="Chiudi" onClick={() => setSettingsOpen(false)} className="grid size-9 place-items-center rounded-full bg-white/8">
              <X className="size-4.5" />
            </button>
          </div>
          <div className="pb-safe no-scrollbar overflow-y-auto px-5 pb-8">{settingsOpen && <SettingsBody />}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

function KeyField({ k, label, help, href }: { k: string; label: string; help: string; href: string }) {
  const v = useSetting(k)
  return (
    <Field label={label}>
      <input
        id={`key-${k}`}
        type="password"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        defaultValue={v}
        key={v === undefined ? 'l' : 'r'}
        onChange={(e) => setSetting(k, e.target.value.trim())}
        className={inputCls}
        placeholder="Incolla la chiave"
      />
      {v ? <span className="block text-[12px] text-verified">Chiave salvata</span> : null}
      <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-zinc-400 underline-offset-2 hover:underline">
        {help} <ExternalLink className="size-3" />
      </a>
    </Field>
  )
}

function SettingsBody() {
  const model = useSetting('geminiModel')
  const nav = useSetting('navigatore')
  const lastBackup = useSetting('lastBackup')
  const [msg, setMsg] = useState('')
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    requestPersistence().then(setPersisted)
  }, [])

  const verify = async () => {
    setMsg('Verifico…')
    try {
      const input = document.getElementById('key-geminiKey') as HTMLInputElement | null
      const key = input?.value.trim() || (await getSetting('geminiKey'))
      // prima la rete, poi il salvataggio: così un database bloccato non blocca la verifica
      const m = await verifyKey(key)
      setMsg(`Chiave valida. Modello: ${m}. Salvo…`)
      await setSetting('geminiKey', key)
      await setSetting('geminiModel', m)
      setMsg(`Chiave valida. Modello: ${m}`)
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="space-y-7 pt-2">
      <section className="space-y-4">
        <h3 className="text-[15px] font-semibold">Intelligenza artificiale</h3>
        <KeyField k="geminiKey" label="Chiave Gemini" help="Crea una chiave gratuita su Google AI Studio" href="https://aistudio.google.com/apikey" />
        <div className="flex items-center gap-3">
          <button onClick={verify} className="h-10 rounded-xl bg-white/8 px-4 text-[14px] font-medium">
            Verifica
          </button>
          <span className="tnum text-[12px] text-zinc-400">{msg || `Modello: ${model || DEFAULT_MODEL}`}</span>
        </div>
        <p className="text-[12px] leading-relaxed text-zinc-500">Le chiavi restano solo su questo telefono e non finiscono nel backup. Con il piano gratuito Google può usare le foto inviate per migliorare i suoi servizi.</p>
      </section>

      <section className="space-y-4">
        <h3 className="text-[15px] font-semibold">Foto di ispirazione</h3>
        <KeyField k="flickrKey" label="Chiave Flickr" help="Richiedi una chiave non commerciale" href="https://www.flickr.com/services/apps/create/apply/" />
        <KeyField k="unsplashKey" label="Access Key Unsplash" help="Crea un’app su Unsplash Developers" href="https://unsplash.com/oauth/applications" />
      </section>

      <section className="space-y-3">
        <h3 className="text-[15px] font-semibold">Navigatore per “Portami lì”</h3>
        <div className="flex gap-2">
          <Pill active={nav !== 'google' && nav !== 'apple'} onClick={() => setSetting('navigatore', '')}>
            Automatico
          </Pill>
          <Pill active={nav === 'apple'} onClick={() => setSetting('navigatore', 'apple')}>
            Apple Maps
          </Pill>
          <Pill active={nav === 'google'} onClick={() => setSetting('navigatore', 'google')}>
            Google Maps
          </Pill>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-[15px] font-semibold">Backup</h3>
        <p className="text-[13px] text-zinc-400">
          Ultimo backup: <span className="tnum text-zinc-200">{lastBackup ? new Date(Number(lastBackup)).toLocaleDateString('it-IT') : 'mai'}</span>
          {persisted === false && ' · Il telefono potrebbe liberare spazio cancellando i dati: installa l’app sulla schermata Home e fai backup spesso.'}
        </p>
        <PrimaryButton
          className="w-full"
          onClick={async () => {
            const blob = await exportZip()
            downloadBlob(blob, `spot-backup-${new Date().toISOString().slice(0, 10)}.zip`)
          }}
        >
          <Download className="size-4.5" /> Esporta backup ZIP
        </PrimaryButton>
        <button onClick={() => file.current?.click()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white/8 text-[15px] font-medium">
          <Upload className="size-4.5" /> Ripristina da backup
        </button>
        <input
          ref={file}
          type="file"
          accept=".zip,application/zip"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f || !confirm('Il ripristino sostituisce tutti gli spot e le foto attuali. Continuare?')) return
            try {
              const r = await importZip(f)
              alert(`Ripristinati ${r.spots} spot e ${r.shots} foto.`)
            } catch (err) {
              alert((err as Error).message)
            }
          }}
        />
      </section>
    </div>
  )
}

/** Promemoria nel Feed se l'ultimo backup è vecchio e ci sono foto tue */
export function BackupReminder() {
  const last = useSetting('lastBackup')
  const { setSettingsOpen } = useApp()
  const [hasImages, setHasImages] = useState(false)
  useEffect(() => {
    db.images.count().then((n) => setHasImages(n > 0))
  }, [])
  if (last === undefined || !hasImages) return null
  const days = last ? Math.floor((Date.now() - Number(last)) / 86400000) : Infinity
  if (days < 14) return null
  return (
    <button onClick={() => setSettingsOpen(true)} className="mb-3 w-full rounded-xl bg-shutter/12 px-3.5 py-3 text-left text-[13px] text-shutter">
      {days === Infinity ? 'Non hai ancora fatto un backup delle tue foto.' : `Ultimo backup ${days} giorni fa.`} Tocca per esportarlo.
    </button>
  )
}
