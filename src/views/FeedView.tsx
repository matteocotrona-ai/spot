import { useMemo } from 'react'
import { Search, Settings } from 'lucide-react'
import { useActiveShots, useSpots } from '@/hooks'
import { useApp } from '@/state'
import { FilterPills, applyFilters, useFilters } from '@/components/Filters'
import { SpotCard } from '@/components/SpotCard'
import { Empty } from '@/components/ui-kit'
import { BackupReminder } from '@/components/SettingsSheet'

export function FeedView() {
  const spots = useSpots()
  const shots = useActiveShots()
  const { setSettingsOpen } = useApp()
  const [f, setF] = useFilters()
  const visible = useMemo(() => applyFilters(spots, shots, f).sort((a, b) => a.citta.localeCompare(b.citta) || b.createdAt - a.createdAt), [spots, shots, f])

  return (
    <div className="pt-safe h-full overflow-y-auto pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+16px)]">
      <header className="sticky top-0 z-10 space-y-3 bg-ink/85 px-4 pt-3 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-[28px] font-bold tracking-tight">Spot</h1>
          <button aria-label="Impostazioni" onClick={() => setSettingsOpen(true)} className="grid size-11 place-items-center rounded-full bg-white/8">
            <Settings className="size-5" />
          </button>
        </div>
        <div className="flex h-11 items-center gap-2 rounded-xl bg-white/6 px-3.5">
          <Search className="size-4 text-zinc-500" />
          <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Cerca" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-500" />
        </div>
        <FilterPills spots={spots} f={f} set={setF} />
      </header>
      <div className="px-4">
        <BackupReminder />
        {visible.length === 0 ? (
          <Empty title="Nessuno spot" text="Cambia i filtri, oppure trova nuovi spot nella tab Scopri." />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {visible.map((s) => (
              <SpotCard key={s.id} spot={s} shots={shots} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
