import { createContext, useContext, useState, type ReactNode } from 'react'

export type Tab = 'mappa' | 'scopri' | 'aggiungi' | 'walk' | 'feed'

export interface InspoTarget {
  nome: string
  citta: string
  landmark: string
  lat: number
  lng: number
  query: string
  hashtag?: string
  spotId?: string
}

export interface RefTarget {
  imageId?: string
  url?: string
  titolo: string
  grande: string
  sotto: string
  righe: string[]
}

export interface AddDraft {
  blob?: Blob
  spotId?: string
  fonteUrl?: string
}

interface AppState {
  tab: Tab
  setTab: (t: Tab) => void
  spotId: string | null
  openSpot: (id: string | null) => void
  reference: RefTarget | null
  openReference: (r: RefTarget | null) => void
  inspiration: InspoTarget | null
  openInspiration: (t: InspoTarget | null) => void
  draft: AddDraft | null
  startAdd: (d: AddDraft) => void
  clearDraft: () => void
  settingsOpen: boolean
  setSettingsOpen: (v: boolean) => void
  focus: { lat: number; lng: number } | null
  focusMap: (p: { lat: number; lng: number }) => void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('mappa')
  const [spotId, openSpot] = useState<string | null>(null)
  const [reference, openReference] = useState<RefTarget | null>(null)
  const [inspiration, openInspiration] = useState<InspoTarget | null>(null)
  const [draft, setDraft] = useState<AddDraft | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null)
  const value: AppState = {
    tab,
    setTab,
    spotId,
    openSpot,
    reference,
    openReference,
    inspiration,
    openInspiration,
    draft,
    startAdd: (d) => {
      setDraft(d)
      openSpot(null)
      openInspiration(null)
      setTab('aggiungi')
    },
    clearDraft: () => setDraft(null),
    settingsOpen,
    setSettingsOpen,
    focus,
    focusMap: (p) => {
      setFocus(p)
      setTab('mappa')
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp fuori da AppProvider')
  return c
}
