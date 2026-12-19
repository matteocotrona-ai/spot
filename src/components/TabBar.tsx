import { Map, Compass, Plus, Route, LayoutGrid } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp, type Tab } from '@/state'
import { haptic } from '@/hooks'
import { cn } from '@/lib/utils'

const TABS: { id: Tab; label: string; icon: typeof Map }[] = [
  { id: 'mappa', label: 'Mappa', icon: Map },
  { id: 'scopri', label: 'Scopri', icon: Compass },
  { id: 'aggiungi', label: 'Aggiungi', icon: Plus },
  { id: 'walk', label: 'Walk', icon: Route },
  { id: 'feed', label: 'Feed', icon: LayoutGrid },
]

export function TabBar() {
  const { tab, setTab } = useApp()
  return (
    <nav className="glass pb-safe fixed inset-x-0 bottom-0 z-[500] border-x-0 border-b-0">
      <div className="mx-auto grid h-[var(--tabbar-h)] max-w-md grid-cols-5 items-center">
        {TABS.map((t) => {
          const active = tab === t.id
          if (t.id === 'aggiungi')
            return (
              <button key={t.id} aria-label={t.label} onClick={() => (haptic(), setTab(t.id))} className="grid place-items-center">
                <span className={cn('grid size-12 place-items-center rounded-full transition-colors', active ? 'bg-shutter text-ink' : 'bg-white text-ink')}>
                  <Plus className="size-6" strokeWidth={2.5} />
                </span>
              </button>
            )
          return (
            <button key={t.id} onClick={() => (haptic(), setTab(t.id))} className="relative flex h-full flex-col items-center justify-center gap-0.5">
              <t.icon className={cn('size-6', active ? 'text-white' : 'text-zinc-500')} strokeWidth={active ? 2.2 : 1.8} />
              <span className={cn('text-[10px] font-medium', active ? 'text-white' : 'text-zinc-500')}>{t.label}</span>
              {active && <motion.span layoutId="tab-dot" className="absolute top-1.5 size-1 rounded-full bg-shutter" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
