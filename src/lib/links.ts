// Utilities for external links and APIs
// IMPORTANT: For Google Maps URLs we always use raw coords as the destination/waypoint.
// Friendly names (especially invented ones like "Airbnb XYZ") fail to geocode, so we
// keep the name only as a label in `query` (which Maps treats as informational, not the lookup key).

export function gmapsLink(lat: number, lng: number, _label?: string) {
  // Drop a pin at the exact coords. Name is unreliable for non-public POIs.
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}

export function gmapsDirections(toLat: number, toLng: number, _label?: string) {
  // Always coords — names of private stays fail to geocode.
  return `https://www.google.com/maps/dir/?api=1&destination=${toLat},${toLng}&travelmode=driving`
}

// Google Maps multi-stop directions URL — coords-only for reliability.
export function gmapsMultiStop(coords: { lat: number; lng: number; name?: string }[]) {
  if (coords.length < 2) return ''
  const fmt = (c: { lat: number; lng: number }) => `${c.lat},${c.lng}`
  const origin = fmt(coords[0])
  const dest = fmt(coords[coords.length - 1])
  const middle = coords.slice(1, -1).map(fmt)
  const wp = middle.length ? `&waypoints=${middle.join('|')}` : ''
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${wp}&travelmode=driving`
}

// Pairwise leg directions between two stops only — coords-only.
export function gmapsLegDirections(a: { lat: number; lng: number; name?: string }, b: { lat: number; lng: number; name?: string }) {
  return `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}&travelmode=driving`
}

export function appleMapsLink(lat: number, lng: number, label?: string) {
  const q = label ? `${label}` : `${lat},${lng}`
  return `https://maps.apple.com/?q=${encodeURIComponent(q)}&ll=${lat},${lng}`
}

export function wazeLink(lat: number, lng: number) {
  return `https://www.waze.com/ul?ll=${lat}%2C${lng}&navigate=yes`
}

export function youtubeSearchLink(name: string) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' French Riviera travel')}`
}

export function youtubeEmbedSearchUrl(name: string) {
  // youtube no-cookie embed search isn't possible, so we open results link
  return youtubeSearchLink(name)
}

export function instagramSearchLink(name: string) {
  return `https://www.instagram.com/explore/tags/${encodeURIComponent(name.toLowerCase().replace(/[^a-z0-9]+/g, ''))}/`
}

export function instagramReelEmbedSrc(reelUrl: string) {
  // Instagram embed
  const m = reelUrl.match(/instagram\.com\/(reel|p|tv)\/([^/?]+)/)
  if (!m) return null
  return `https://www.instagram.com/${m[1]}/${m[2]}/embed`
}

export function theforkSearchLink(name: string, city = '') {
  return `https://www.thefork.com/search?searchText=${encodeURIComponent(name + ' ' + city)}`
}

export function tripadvisorSearchLink(name: string) {
  return `https://www.tripadvisor.com/Search?q=${encodeURIComponent(name)}`
}

// OSRM public demo server — no key needed, free for low traffic
export interface RouteLeg { distanceMeters: number; durationSeconds: number }
export interface RouteResult {
  distanceMeters: number
  durationSeconds: number
  geometry: GeoJSON.LineString
  legs: RouteLeg[]
}

export async function osrmRoute(coords: { lat: number; lng: number }[]): Promise<RouteResult | null> {
  if (coords.length < 2) return null
  const path = coords.map(c => `${c.lng},${c.lat}`).join(';')
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    const j = await r.json()
    const route = j.routes?.[0]
    if (!route) return null
    return {
      distanceMeters: route.distance,
      durationSeconds: route.duration,
      geometry: route.geometry,
      legs: (route.legs || []).map((l: any) => ({ distanceMeters: l.distance, durationSeconds: l.duration }))
    }
  } catch {
    return null
  }
}

export interface ParkingNode { id: number; lat: number; lng: number; name?: string; type?: string }

/** Car parks near a point, from the public Overpass server. Returns null when the server is busy or times out. */
export async function fetchParkingNearby(lat: number, lng: number, radius = 600): Promise<ParkingNode[] | null> {
  const query = `[out:json][timeout:15];
    (
      node["amenity"="parking"](around:${radius},${lat},${lng});
      way["amenity"="parking"](around:${radius},${lat},${lng});
    );
    out center 30;`
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 40000)
  try {
    const r = await fetch(url, { signal: ctl.signal })
    if (!r.ok) return null
    const j = await r.json()
    const out: ParkingNode[] = []
    for (const el of j.elements || []) {
      const lat2 = el.lat ?? el.center?.lat
      const lng2 = el.lon ?? el.center?.lon
      if (lat2 == null || lng2 == null) continue
      out.push({
        id: el.id, lat: lat2, lng: lng2,
        name: el.tags?.name,
        type: el.tags?.parking
      })
    }
    return out
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function formatDuration(sec: number) {
  if (sec < 60) return `${Math.round(sec)}s`
  const m = Math.round(sec / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rem = m % 60
  return rem ? `${h}h ${rem}m` : `${h}h`
}

export function formatKm(m: number) {
  return `${(m / 1000).toFixed(1)} km`
}
