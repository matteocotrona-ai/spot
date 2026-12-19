import { useEffect, useState } from 'react'
import { AppProvider, useApp, type Tab } from '@/state'
import { TabBar } from '@/components/TabBar'
import { SpotMap } from '@/components/SpotMap'
import { SpotModal } from '@/components/SpotModal'
import { ReferenceView } from '@/components/ReferenceView'
import { SettingsSheet } from '@/components/SettingsSheet'
import { InspirationPanel } from '@/components/InspirationPanel'
import { FeedView } from '@/views/FeedView'
import { DiscoverView } from '@/views/DiscoverView'
import { AddSpotFlow } from '@/views/AddSpotFlow'
import { PhotoWalkPlanner } from '@/views/PhotoWalkPlanner'
import { DB_BLOCKED_MSG, requestPersistence } from '@/storage/localDb'
import { cn } from '@/lib/utils'

const VIEWS: Record<Tab, () => React.ReactElement> = {
  mappa: SpotMap,
  scopri: DiscoverView,
  aggiungi: AddSpotFlow,
  walk: PhotoWalkPlanner,
  feed: FeedView,
}

function Shell() {
  const { tab } = useApp()
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    requestPersistence()
    const h = () => setBlocked(true)
    window.addEventListener('db-blocked', h)
    return () => window.removeEventListener('db-blocked', h)
  }, [])
  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      {/* Le viste restano montate: niente stato perso cambiando tab */}
      {(Object.keys(VIEWS) as Tab[]).map((t) => {
        const V = VIEWS[t]
        return (
          <section key={t} className={cn('absolute inset-0', tab !== t && 'invisible pointer-events-none')} aria-hidden={tab !== t}>
            <V />
          </section>
        )
      })}
      {blocked && <div className="pt-safe fixed inset-x-0 top-0 z-[900] bg-golden px-4 py-3 text-[13px] font-medium text-ink">{DB_BLOCKED_MSG}</div>}
      <TabBar />
      <SpotModal />
      <InspirationPanel />
      <SettingsSheet />
      <ReferenceView />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
