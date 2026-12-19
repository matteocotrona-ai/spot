import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, CircleMarker } from 'react-leaflet'
import { LocateFixed, Search, SunMedium, X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { statoSpot, type Spot } from '@/data/types'
import { useActiveShots, useSpots } from '@/hooks'
import { useApp } from '@/state'
import { FilterPills, applyFilters, useFilters } from './Filters'
import { IconButton, LightStrip, STATO_COLOR } from './ui-kit'
import { deviceTz } from '@/lib/light'
import { TILE_ATTR, TILE_URL } from '@/lib/tiles'


function pinIcon(s: Spot, selected: boolean) {
  const c = STATO_COLOR[statoSpot(s)]
  const size = selected ? 22 : 16
  const ring = s.candidato ? `border:2px dashed ${c};background:transparent` : `background:${c};border:2px solid #09090b`
  return L.divIcon({
    className: '',
    iconSize: [size + 16, size + 16],
    iconAnchor: [(size + 16) / 2, (size + 16) / 2],
    html: `<div style="width:${size + 16}px;height:${size + 16}px;display:grid;place-items:center"><div style="width:${size}px;height:${size}px;border-radius:999px;${ring};box-shadow:0 0 0 ${selected ? 6 : 0}px ${c}33"></div></div>`,
  })
}

function FitTo({ spots }: { spots: Spot[] }) {
  const map = useMap()
  const key = spots.map((s) => s.id).join()
  useEffect(() => {
    if (!spots.length) return
    if (spots.length === 1) map.flyTo([spots[0].lat, spots[0].lng], 16, { duration: 0.6 })
    else map.flyToBounds(L.latLngBounds(spots.map((s) => [s.lat, s.lng])), { padding: [60, 60], maxZoom: 16, duration: 0.6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return null
}

function FocusOn({ p }: { p: { lat: number; lng: number } | null }) {
  const map = useMap()
  useEffect(() => {
    if (p) map.flyTo([p.lat, p.lng], 16, { duration: 0.6 })
  }, [p, map])
  return null
}

export function SpotMap() {
  const spots = useSpots()
  const shots = useActiveShots()
  const { openSpot, spotId, focus } = useApp()
  const [f, setF] = useFilters()
  const [searchOpen, setSearchOpen] = useState(false)
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [geoErr, setGeoErr] = useState('')
  const [lightOpen, setLightOpen] = useState(false)
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: 45, lng: 10 })
  const visible = useMemo(() => applyFilters(spots, shots, f), [spots, shots, f])
  const filtered = f.citta || f.variante || f.accesso || f.soloVerificati || f.q

  const locate = () => {
    setGeoErr('')
    navigator.geolocation.getCurrentPosition(
      (p) => setMe({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setGeoErr('Posizione non disponibile: consenti l’accesso alla posizione nelle impostazioni del telefono.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="relative h-full">
      <MapContainer center={[45, 10]} zoom={4} zoomControl={false} className="absolute inset-0" attributionControl>
        <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} className="dark-tiles" />
        <CenterTracker onMove={setCenter} />
        <InvalidateOnShow />
        {visible.map((s) => (
          <Marker key={s.id} position={[s.lat, s.lng]} icon={pinIcon(s, s.id === spotId)} eventHandlers={{ click: () => openSpot(s.id) }} />
        ))}
        {me && <CircleMarker center={[me.lat, me.lng]} radius={7} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0a84ff', fillOpacity: 1 }} />}
        <FitTo spots={filtered ? visible : spots} />
        <FocusOn p={me ?? focus} />
      </MapContainer>

      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-[400] space-y-2 px-4 pt-3">
        <div className="pointer-events-auto">
          {searchOpen ? (
            <div className="glass flex h-11 items-center gap-2 rounded-full px-4">
              <Search className="size-4 text-zinc-400" />
              <input autoFocus value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Cerca uno spot o una città" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-500" />
              <button aria-label="Chiudi ricerca" onClick={() => (setSearchOpen(false), setF({ ...f, q: '' }))}>
                <X className="size-4 text-zinc-400" />
              </button>
            </div>
          ) : (
            <button onClick={() => setSearchOpen(true)} className="glass flex h-11 w-full items-center gap-2 rounded-full px-4 text-[15px] text-zinc-500">
              <Search className="size-4" />
              Cerca uno spot o una città
              <span className="tnum ml-auto text-[13px] text-zinc-400">{visible.length} spot</span>
            </button>
          )}
        </div>
        <div className="pointer-events-auto">
          <FilterPills spots={spots} f={f} set={setF} />
        </div>
      </div>

      {spots.length === 0 && (
        <div className="glass absolute inset-x-4 top-1/3 z-[400] rounded-2xl p-4 text-center">
          <p className="text-[16px] font-semibold">Ancora nessuno spot</p>
          <p className="mt-1 text-[13px] text-zinc-400">Vai su Scopri e scrivi una città, oppure carica una foto da Aggiungi.</p>
        </div>
      )}
      <div className="absolute right-4 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+16px)] z-[400] flex flex-col gap-3">
        <IconButton label="Luce di oggi" onClick={() => setLightOpen((v) => !v)} className={lightOpen ? 'bg-white text-ink' : ''}>
          <SunMedium className="size-5" />
        </IconButton>
        <IconButton label="Centra su di me" onClick={locate}>
          <LocateFixed className="size-5" />
        </IconButton>
      </div>

      <AnimatePresence>
        {(lightOpen || geoErr) && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="glass absolute left-4 right-20 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+16px)] z-[400] rounded-2xl p-3"
          >
            {geoErr ? (
              <p className="text-[13px] text-zinc-300">{geoErr}</p>
            ) : (
              <>
                <p className="mb-2 text-[12px] text-zinc-400">Luce di oggi al centro della mappa (ora del telefono)</p>
                <LightStrip lat={center.lat} lng={center.lng} timeZone={deviceTz()} compact />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function CenterTracker({ onMove }: { onMove: (p: { lat: number; lng: number }) => void }) {
  const map = useMap()
  useEffect(() => {
    const h = () => {
      const c = map.getCenter()
      onMove({ lat: c.lat, lng: c.lng })
    }
    map.on('moveend', h)
    return () => {
      map.off('moveend', h)
    }
  }, [map, onMove])
  return null
}

function InvalidateOnShow() {
  const map = useMap()
  const { tab } = useApp()
  useEffect(() => {
    if (tab === 'mappa') setTimeout(() => map.invalidateSize(), 50)
  }, [tab, map])
  return null
}
