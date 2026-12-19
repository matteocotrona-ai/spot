import { type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Sunrise, Sunset, Moon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { haptic } from '@/hooks'
import { STATO_LABEL, type SpotStato } from '@/data/types'
import { fmtTime, lightTimes } from '@/lib/light'
import { useImageUrl } from '@/lib/images'

export function Pill({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      onClick={() => {
        haptic()
        onClick?.()
      }}
      className={cn(
        'h-9 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-colors active:scale-95',
        active ? 'bg-white text-ink' : 'glass text-zinc-300',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({ className, children, label, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button aria-label={label} title={label} className={cn('glass grid size-12 place-items-center rounded-full text-zinc-100 active:scale-95', className)} {...p}>
      {children}
    </button>
  )
}

export function PrimaryButton({ className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn('flex h-13 items-center justify-center gap-2 rounded-2xl bg-shutter px-5 text-[15px] font-semibold text-ink active:scale-[0.98] disabled:opacity-40', className)} {...p}>
      {children}
    </button>
  )
}

export function SecondaryButton({ className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn('flex h-13 items-center justify-center gap-2 rounded-2xl bg-white/10 px-5 text-[15px] font-semibold text-white active:scale-[0.98] disabled:opacity-40', className)} {...p}>
      {children}
    </button>
  )
}

export const STATO_COLOR: Record<SpotStato, string> = {
  verificato: 'var(--color-verified)',
  da_verificare: 'var(--color-pending)',
  privato: 'var(--color-private)',
}

export function StatusBadge({ stato }: { stato: SpotStato }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white/8 px-2.5 text-[12px] font-medium" style={{ color: STATO_COLOR[stato] }}>
      <span className="size-1.5 rounded-full" style={{ background: STATO_COLOR[stato] }} />
      {STATO_LABEL[stato]}
    </span>
  )
}

/** Foto 9:16 o segnaposto se non c'è ancora un'immagine */
export function ShotFrame({ imageId, previewUrl, previewLabel = 'Anteprima del luogo', kind = 'thumb', className, label, children }: { imageId?: string; previewUrl?: string; previewLabel?: string; kind?: 'thumb' | 'blob'; className?: string; label?: string; children?: ReactNode }) {
  const url = useImageUrl(imageId, kind)
  return (
    <div className={cn('relative aspect-[9/16] overflow-hidden rounded-2xl bg-zinc-900', className)}>
      {url ? (
        <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={url} alt={label ?? ''} className="absolute inset-0 size-full object-cover" draggable={false} />
      ) : previewUrl ? (
        <>
          <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={previewUrl} alt={label ?? ''} className="absolute inset-0 size-full object-cover" draggable={false} />
          <span className="absolute top-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-zinc-200 backdrop-blur">{previewLabel}</span>
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_80%_at_50%_100%,#27272a,#09090b)] p-4 text-center">
          <div className="space-y-1">
            <div className="mx-auto h-16 w-6 rounded-full border border-dashed border-white/20" />
            <p className="text-[11px] text-zinc-500">Nessuna foto</p>
          </div>
        </div>
      )}
      {children}
    </div>
  )
}

export function LightStrip({ lat, lng, timeZone, compact }: { lat: number; lng: number; timeZone?: string; compact?: boolean }) {
  const t = lightTimes(lat, lng)
  const items = [
    { icon: Sunrise, label: 'Golden', value: fmtTime(t.goldenStart, timeZone), color: 'text-golden' },
    { icon: Sunset, label: 'Tramonto', value: fmtTime(t.sunset, timeZone), color: 'text-orange-300' },
    { icon: Moon, label: 'Blue hour', value: `${fmtTime(t.blueStart, timeZone)}–${fmtTime(t.blueEnd, timeZone)}`, color: 'text-blue-hour' },
  ]
  return (
    <div className={cn('grid grid-cols-3 gap-2', compact && 'gap-1')}>
      {items.map((i) => (
        <div key={i.label} className="rounded-xl bg-white/5 px-2.5 py-2">
          <div className={cn('flex items-center gap-1 text-[11px]', i.color)}>
            <i.icon className="size-3.5" />
            {i.label}
          </div>
          <div className="tnum mt-0.5 text-[14px] font-semibold text-white">{i.value}</div>
        </div>
      ))}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] text-zinc-400">{label}</span>
      {children}
    </label>
  )
}

export const inputCls = 'w-full rounded-xl bg-white/6 px-3.5 py-3 text-[16px] text-white placeholder:text-zinc-500 outline-none focus:ring-2 focus:ring-shutter/60'

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xs space-y-2 py-16 text-center">
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="text-[14px] text-zinc-400">{text}</p>
      {action && <div className="pt-3">{action}</div>}
    </div>
  )
}

/** Barra di caricamento sottile e fluida (indeterminata) */
export function TopProgress({ active, className }: { active: boolean; className?: string }) {
  return (
    <div className={cn('h-0.5 w-full overflow-hidden rounded-full transition-opacity', active ? 'opacity-100' : 'opacity-0', className)} aria-hidden={!active}>
      <div className="progress-indeterminate h-full w-1/3 rounded-full bg-shutter" />
    </div>
  )
}

/** Card 9:16 vuote mentre i risultati arrivano */
export function SkeletonGrid({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="aspect-[9/16] animate-pulse rounded-2xl bg-white/6" />
      ))}
    </div>
  )
}
