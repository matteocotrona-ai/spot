import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import type { LatLng } from '@/data/types'
import { TILE_ATTR, TILE_URL } from '@/lib/tiles'

const icon = L.divIcon({
  className: '',
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  html: '<svg width="36" height="36" viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="#ffd60a" stroke="#09090b" stroke-width="1.5"/><circle cx="12" cy="10" r="2.6" fill="#09090b"/></svg>',
})

function Recenter({ p }: { p: LatLng }) {
  const map = useMap()
  useEffect(() => {
    map.setView([p.lat, p.lng], Math.max(map.getZoom(), 16))
  }, [p.lat, p.lng, map])
  return null
}

/** Mini mappa con pin trascinabile per fissare il punto esatto del fotografo */
export function PinPicker({ value, onChange }: { value: LatLng; onChange: (p: LatLng) => void }) {
  const handlers = useMemo(
    () => ({
      dragend(e: L.LeafletEvent) {
        const ll = (e.target as L.Marker).getLatLng()
        onChange({ lat: ll.lat, lng: ll.lng })
      },
    }),
    [onChange],
  )
  return (
    <div className="h-56 overflow-hidden rounded-2xl">
      <MapContainer center={[value.lat, value.lng]} zoom={16} zoomControl={false} className="size-full">
        <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} className="dark-tiles" />
        <Marker position={[value.lat, value.lng]} draggable icon={icon} eventHandlers={handlers} />
        <Recenter p={value} />
      </MapContainer>
    </div>
  )
}
