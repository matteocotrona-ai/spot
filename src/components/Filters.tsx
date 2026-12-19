import { useState } from 'react'
import type { Accesso, Shot, Spot, Variante } from '@/data/types'
import { ACCESSO_LABEL, VARIANTE_LABEL, statoSpot } from '@/data/types'
import { Pill } from './ui-kit'

export interface FilterState {
  citta: string | null
  variante: Variante | null
  accesso: Accesso | null
  soloVerificati: boolean
  q: string
}

export function useFilters() {
  return useState<FilterState>({ citta: null, variante: null, accesso: null, soloVerificati: false, q: '' })
}

export function applyFilters(spots: Spot[], shots: Shot[], f: FilterState) {
  const q = f.q.trim().toLowerCase()
  return spots.filter((s) => {
    if (f.citta && s.citta !== f.citta) return false
    if (f.accesso && s.accessibilita !== f.accesso) return false
    if (f.soloVerificati && statoSpot(s) !== 'verificato') return false
    if (f.variante && !shots.some((x) => x.spotId === s.id && x.variante === f.variante)) return false
    if (q && !`${s.nome} ${s.citta} ${s.perche ?? ''}`.toLowerCase().includes(q)) return false
    return true
  })
}

export function FilterPills({ spots, f, set }: { spots: Spot[]; f: FilterState; set: (f: FilterState) => void }) {
  const cities = [...new Set(spots.map((s) => s.citta))].sort()
  const toggle = <K extends keyof FilterState>(k: K, v: FilterState[K]) => set({ ...f, [k]: f[k] === v ? null : v })
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {cities.map((c) => (
        <Pill key={c} active={f.citta === c} onClick={() => toggle('citta', c)}>
          {c}
        </Pill>
      ))}
      <span className="w-px shrink-0 bg-white/10" />
      {(Object.keys(VARIANTE_LABEL) as Variante[]).map((v) => (
        <Pill key={v} active={f.variante === v} onClick={() => toggle('variante', v)}>
          {VARIANTE_LABEL[v]}
        </Pill>
      ))}
      <span className="w-px shrink-0 bg-white/10" />
      <Pill active={f.soloVerificati} onClick={() => set({ ...f, soloVerificati: !f.soloVerificati })}>
        Verificati
      </Pill>
      {(Object.keys(ACCESSO_LABEL) as Accesso[]).map((a) => (
        <Pill key={a} active={f.accesso === a} onClick={() => toggle('accesso', a)}>
          {ACCESSO_LABEL[a]}
        </Pill>
      ))}
    </div>
  )
}
