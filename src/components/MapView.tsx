import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import { POI, CATEGORY_META } from '../types'
import { ParkingNode } from '../lib/links'

interface Props {
  pois: POI[]
  selectedId: string | null
  onSelect: (id: string) => void
  favorites: Set<string>
  itineraryIds: string[]
  parking: ParkingNode[]
  routeGeometry: GeoJSON.LineString | null
  flyToId: string | null
  tripStopOrder?: Map<string, number> | null
  fitTripBounds?: boolean
  userLocation?: { lat: number; lng: number } | null
  tripOverlays?: TripOverlay[] | null
  fitOverlayBounds?: boolean
}

export interface TripOverlay {
  id: string
  color: string
  coords: [number, number][]            // straight-line fallback / always available
  geometry?: GeoJSON.LineString | null  // OSRM road geometry, optional
  label?: string                        // e.g. "Day 1"
}

function pinIcon(p: POI, isFav: boolean, order?: number): L.DivIcon {
  const color = CATEGORY_META[p.category].color
  const badge = order != null ? `<span class="poi-pin-badge">${order}</span>` : ''
  const heart = p.pick ? `<span class="poi-pin-heart" title="Girlfriend's pick">♥</span>` : ''
  return L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div class="poi-pin ${isFav ? 'fav' : ''} ${p.pick ? 'pick' : ''}" style="border-color:${color}">${p.emoji}${badge}${heart}</div>`
  })
}

// The map runs full-bleed under the floating panels, so "fit" and "fly to" leave room for them.
// Desktop: the list panel on the left and (when open) the detail panel on the right.
// Phone: the header on top and the drawer at the bottom.
function mapPadding(extra = 40): { paddingTopLeft: L.PointExpression; paddingBottomRight: L.PointExpression } {
  const panel = document.querySelector('[data-panel]')?.getBoundingClientRect()
  const detail = document.querySelector('[data-detail]')?.getBoundingClientRect()
  let top = extra, left = extra, right = extra, bottom = extra
  if (window.innerWidth >= 768) {
    if (panel) left += panel.right
    if (detail) right += window.innerWidth - detail.left
  } else {
    top += 64
    if (panel) bottom += Math.min(window.innerHeight - panel.top, window.innerHeight * 0.6)
  }
  return { paddingTopLeft: [left, top], paddingBottomRight: [right, bottom] }
}

function flyToPoint(map: L.Map, lat: number, lng: number, duration: number) {
  const ll = L.latLng(lat, lng)
  map.flyToBounds(L.latLngBounds(ll, ll), { ...mapPadding(0), maxZoom: Math.max(map.getZoom(), 13), duration })
}

const parkingIcon = L.divIcon({
  className: '',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  html: `<div class="parking-pin">P</div>`
})

export default function MapView(props: Props) {
  const elRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const clusterRef = useRef<any>(null)
  const markerById = useRef<Map<string, L.Marker>>(new Map())
  const parkingLayerRef = useRef<L.LayerGroup | null>(null)
  const routeLayerRef = useRef<L.GeoJSON | null>(null)
  const itineraryLineRef = useRef<L.Polyline | null>(null)
  const userMarkerRef = useRef<L.Marker | null>(null)
  const overlayLayerRef = useRef<L.LayerGroup | null>(null)

  // Init map once
  useEffect(() => {
    if (!elRef.current || mapRef.current) return
    const map = L.map(elRef.current, { zoomControl: false, preferCanvas: true })
      .setView([43.6, 7.0], 9)
    L.control.zoom({ position: 'topright' }).addTo(map)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map)
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>')
    mapRef.current = map
    // cluster
    const cluster = (L as any).markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 45,
      iconCreateFunction: (c: any) => L.divIcon({
        html: `<div class="marker-cluster-custom" style="width:${36 + Math.min(c.getChildCount(), 30)}px;height:${36 + Math.min(c.getChildCount(), 30)}px">${c.getChildCount()}</div>`,
        className: '', iconSize: L.point(40, 40)
      })
    })
    map.addLayer(cluster)
    clusterRef.current = cluster
    parkingLayerRef.current = L.layerGroup().addTo(map)
    overlayLayerRef.current = L.layerGroup().addTo(map)
  }, [])

  // Multi-day trip overlays (Plan tab overview mode)
  useEffect(() => {
    const map = mapRef.current
    const layer = overlayLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    const overlays = props.tripOverlays
    if (!overlays || overlays.length === 0) return

    const allPts: [number, number][] = []
    for (const ov of overlays) {
      if (ov.geometry && ov.geometry.coordinates && ov.geometry.coordinates.length > 1) {
        L.geoJSON(ov.geometry as any, {
          style: { color: ov.color, weight: 4.5, opacity: 0.85 }
        }).addTo(layer)
        for (const [lng, lat] of ov.geometry.coordinates) allPts.push([lat, lng])
      } else if (ov.coords.length > 1) {
        L.polyline(ov.coords, { color: ov.color, weight: 3.5, opacity: 0.7, dashArray: '5 7' }).addTo(layer)
        for (const c of ov.coords) allPts.push(c)
      }
      // numbered colored stop markers
      ov.coords.forEach((c, i) => {
        const icon = L.divIcon({
          className: '',
          iconSize: [24, 24], iconAnchor: [12, 12],
          html: `<div class="day-stop-pin" style="background:${ov.color}">${i + 1}</div>`
        })
        L.marker(c, { icon, zIndexOffset: 500 })
          .bindTooltip(`${ov.label || ''} · stop ${i + 1}`, { direction: 'top', offset: [0, -10] })
          .addTo(layer)
      })
    }
    if (props.fitOverlayBounds && allPts.length > 1) {
      try { map.fitBounds(L.latLngBounds(allPts), { ...mapPadding(), maxZoom: 12 }) } catch {}
    }
  }, [props.tripOverlays, props.fitOverlayBounds])

  // Sync POI markers
  useEffect(() => {
    const cluster = clusterRef.current
    if (!cluster) return
    cluster.clearLayers()
    markerById.current.clear()
    for (const p of props.pois) {
      const order = props.tripStopOrder?.get(p.id)
      const heartLabel = p.pick ? ' ♥' : ''
      const m = L.marker([p.lat, p.lng], { icon: pinIcon(p, props.favorites.has(p.id), order), zIndexOffset: p.pick ? 800 : 0 })
        .bindTooltip(`<b>${order != null ? `${order}. ` : ''}${p.name}${heartLabel}</b><br><small>${p.tag}</small>`, { direction: 'top', offset: [0, -14] })
      m.on('click', () => props.onSelect(p.id))
      cluster.addLayer(m)
      markerById.current.set(p.id, m)
    }
  }, [props.pois, props.favorites, props.tripStopOrder])

  // Fit bounds when a trip route is shown
  useEffect(() => {
    if (!props.fitTripBounds) return
    const map = mapRef.current
    if (!map || props.pois.length < 2) return
    const bounds = L.latLngBounds(props.pois.map(p => [p.lat, p.lng] as [number, number]))
    try { map.fitBounds(bounds, { ...mapPadding(), maxZoom: 12 }) } catch {}
  }, [props.fitTripBounds, props.pois])

  // Parking sync
  useEffect(() => {
    const layer = parkingLayerRef.current
    if (!layer) return
    layer.clearLayers()
    for (const p of props.parking) {
      const m = L.marker([p.lat, p.lng], { icon: parkingIcon })
        .bindTooltip(p.name || `Parking ${p.type || ''}`, { direction: 'top', offset: [0, -10] })
      m.addTo(layer)
    }
  }, [props.parking])

  // Driving route geometry sync
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current)
      routeLayerRef.current = null
    }
    if (props.routeGeometry) {
      const layer = L.geoJSON(props.routeGeometry as any, {
        style: { color: '#b3204f', weight: 5, opacity: .85 }
      }).addTo(map)
      routeLayerRef.current = layer
      try { map.fitBounds(layer.getBounds(), mapPadding()) } catch {}
    }
  }, [props.routeGeometry])

  // Itinerary dashed connector (rendered when no proper route geometry)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (itineraryLineRef.current) {
      map.removeLayer(itineraryLineRef.current)
      itineraryLineRef.current = null
    }
    if (!props.routeGeometry && props.itineraryIds.length > 1) {
      const pts = props.itineraryIds
        .map(id => props.pois.find(p => p.id === id))
        .filter(Boolean)
        .map(p => [p!.lat, p!.lng] as [number, number])
      const line = L.polyline(pts, { color: '#b3204f', weight: 3, dashArray: '6 8', opacity: .7 }).addTo(map)
      itineraryLineRef.current = line
    }
  }, [props.itineraryIds, props.pois, props.routeGeometry])

  // Fly to
  useEffect(() => {
    if (!props.flyToId) return
    const map = mapRef.current
    const p = props.pois.find(x => x.id === props.flyToId)
    if (!map || !p) return
    flyToPoint(map, p.lat, p.lng, 0.8)
  }, [props.flyToId, props.pois])

  // Highlight selected
  useEffect(() => {
    if (!props.selectedId) return
    const m = markerById.current.get(props.selectedId)
    if (m) m.openTooltip()
  }, [props.selectedId])

  // User location pulse marker
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (userMarkerRef.current) { map.removeLayer(userMarkerRef.current); userMarkerRef.current = null }
    if (props.userLocation) {
      const icon = L.divIcon({
        className: '',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: `<div class="user-loc-pin"><span class="user-loc-pulse"></span><span class="user-loc-dot"></span></div>`
      })
      const m = L.marker([props.userLocation.lat, props.userLocation.lng], { icon, zIndexOffset: 1000 }).addTo(map)
      userMarkerRef.current = m
      flyToPoint(map, props.userLocation.lat, props.userLocation.lng, 0.6)
    }
  }, [props.userLocation])

  return <div ref={elRef} className="absolute inset-0" role="application" aria-label="Map of the trip" />
}
