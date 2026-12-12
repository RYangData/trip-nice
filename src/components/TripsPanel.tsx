import { useEffect, useMemo, useState } from 'react'
import { POI } from '../types'
import {
  osrmRoute, formatDuration, formatKm,
  gmapsMultiStop, gmapsLegDirections, RouteResult
} from '../lib/links'
import StopPicker from './StopPicker'
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, Pencil, Plus, RotateCcw, X } from 'lucide-react'
import { PlaceImage, Cta, EXT } from './ui'
import { DAY_COLORS } from '../lib/dayColors'

export interface TripSuggestion {
  name: string
  kind: string
  blurb: string
  lat: number
  lng: number
  url?: string
}

export interface TripDay {
  id: string
  date: string
  iso?: string
  title: string
  subtitle: string
  stops: string[]
  suggestions?: TripSuggestion[]
}

interface Props {
  trips: TripDay[]
  pois: POI[]
  activeTripId: string | null
  onSelectTrip: (id: string | null) => void
  onSelectPOI: (id: string) => void
  setRoute: (g: GeoJSON.LineString | null) => void
  // Editable trip API
  addStop: (tripId: string, poiId: string, atIndex?: number) => void
  removeStop: (tripId: string, poiId: string) => void
  moveStop: (tripId: string, poiId: string, dir: -1 | 1) => void
  resetDay: (tripId: string) => void
  isModified: (tripId: string) => boolean
}

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}


export default function TripsPanel({
  trips, pois, activeTripId, onSelectTrip, onSelectPOI, setRoute,
  addStop, removeStop, moveStop, resetDay, isModified,
}: Props) {
  const [routeCache, setRouteCache] = useState<Record<string, RouteResult | null>>({})
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editMode, setEditMode] = useState(false)

  const today = todayISO()
  const todayTrip = useMemo(() => trips.find(t => t.iso === today) || null, [trips, today])
  // Past days are only dimmed while the trip is under way; once it is over every day reads normally.
  const tripUnderWay = trips.some(t => t.iso && t.iso >= today)

  // When a trip's stops change while it's active, invalidate cached route + refetch
  useEffect(() => {
    if (!activeTripId) { setRoute(null); return }
    const trip = trips.find(t => t.id === activeTripId)
    if (!trip) return
    const stopsKey = trip.stops.join(',')
    const cached = routeCache[`${trip.id}|${stopsKey}`]
    if (cached) { setRoute(cached.geometry); return }
    const coords = trip.stops
      .map(id => pois.find(p => p.id === id))
      .filter(Boolean)
      .map(p => ({ lat: p!.lat, lng: p!.lng }))
    if (coords.length < 2) { setRoute(null); return }
    setLoadingId(trip.id)
    osrmRoute(coords).then(r => {
      setRouteCache(c => ({ ...c, [`${trip.id}|${stopsKey}`]: r }))
      setRoute(r?.geometry || null)
      setLoadingId(null)
    })
  }, [activeTripId, trips, pois])

  const activeTrip = activeTripId ? trips.find(t => t.id === activeTripId) || null : null

  // Bring the opened day to the top of the list so its actions are in view.
  useEffect(() => {
    if (activeTripId) document.getElementById(`day-${activeTripId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [activeTripId])
  const activeExcludeIds = useMemo(() => new Set(activeTrip?.stops || []), [activeTrip])

  return (
    <div className="px-4 py-4 space-y-3">
      <div>
        <h2 className="t-h1">Your {trips.length}-day trip</h2>
        <p className="t-caption text-ink-soft mt-1">
          Every day has its stops in order, the drive between them and a one-tap Google Maps route.
          Open a day to focus the map on it. With none open, all {trips.length} are drawn, one colour each.
        </p>
      </div>

      {todayTrip && activeTripId !== todayTrip.id && (
        <button onClick={() => onSelectTrip(todayTrip.id)} className="card is-active w-full text-left p-4 hover:bg-accent-tint transition-colors">
          <span className="t-label text-accent-deep flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" /> Today
          </span>
          <span className="t-h2 block mt-1">{todayTrip.title}</span>
          <span className="t-caption text-ink-soft block mt-0.5">{todayTrip.subtitle}</span>
        </button>
      )}

      {trips.map((trip, dayIdx) => {
        const dayColor = DAY_COLORS[dayIdx % DAY_COLORS.length]
        const stopPois = trip.stops
          .map(id => pois.find(p => p.id === id))
          .filter((p): p is POI => !!p)
        const isActive = activeTripId === trip.id
        const isToday = trip.iso === today
        const isPast = tripUnderWay && trip.iso ? trip.iso < today : false
        const stopsKey = trip.stops.join(',')
        const route = routeCache[`${trip.id}|${stopsKey}`]
        const gmapsUrl = gmapsMultiStop(stopPois.map(p => ({ lat: p.lat, lng: p.lng, name: p.name })))
        const modified = isModified(trip.id)
        const stopsLabel = `${stopPois.length} stop${stopPois.length === 1 ? '' : 's'}`

        return (
          <section key={trip.id} id={`day-${trip.id}`} className={`card overflow-hidden scroll-mt-3 ${isActive ? 'is-active' : ''} ${isPast ? 'opacity-70' : ''}`}>
            <button
              onClick={() => { onSelectTrip(isActive ? null : trip.id); if (isActive) setEditMode(false) }}
              aria-expanded={isActive}
              className="w-full text-left p-4 hover:bg-paper transition-colors">
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: dayColor }} aria-hidden="true" />
                    <span className="t-label text-ink-soft">Day {dayIdx + 1} · {trip.date}</span>
                    {isToday && <span className="pill t-label">Today</span>}
                    {modified && <span className="pill t-label" title="You have edited this day">Edited</span>}
                  </span>
                  <span className="t-h2 block mt-1.5">{trip.title}</span>
                  <span className="t-caption text-ink-soft block mt-0.5 line-clamp-1">{trip.subtitle}</span>
                </span>
                <span className="text-ink-soft flex-shrink-0 mt-0.5" aria-hidden="true">
                  {isActive ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </span>
              </span>

              {!isActive && stopPois.length > 0 && (
                <span className="mt-3 flex gap-1.5 overflow-hidden">
                  {stopPois.slice(0, 6).map(p => (
                    <PlaceImage key={p.id} poi={p} className="w-12 h-12 rounded-[10px] flex-shrink-0" />
                  ))}
                  {stopPois.length > 6 && (
                    <span className="ph w-12 h-12 rounded-[10px] flex-shrink-0 t-caption font-semibold">+{stopPois.length - 6}</span>
                  )}
                </span>
              )}

              <span className="mt-2.5 block t-caption text-ink-soft">
                {stopsLabel}
                {loadingId === trip.id && ' · working out the drive…'}
                {route && ` · ${formatDuration(route.durationSeconds)} drive · ${formatKm(route.distanceMeters)}`}
              </span>
            </button>

            {isActive && (
              <div className="border-t border-line">
                {/* Actions first */}
                <div className="p-3 flex flex-wrap items-center gap-2">
                  {gmapsUrl && (
                    <Cta className="flex-1 min-w-[200px]" href={gmapsUrl} label="Open the day in Google Maps"
                      win={route ? `Drive ${stopsLabel} · ${formatDuration(route.durationSeconds)}` : `Drive all ${stopsLabel}`} />
                  )}
                  <button onClick={() => setEditMode(m => !m)} aria-pressed={editMode} className={`btn ${editMode ? 'btn-primary' : ''}`}>
                    {editMode ? <><Check size={16} /> Done</> : <><Pencil size={15} /> Edit</>}
                  </button>
                </div>

                {editMode && (
                  <div className="px-3 pb-3 flex flex-wrap items-center gap-2">
                    <button className="btn" onClick={() => setPickerOpen(true)}><Plus size={16} /> Add a stop</button>
                    {modified && (
                      <button className="btn" onClick={() => {
                        if (confirm('Reset this day to the original suggestion?')) resetDay(trip.id)
                      }}>
                        <RotateCcw size={15} /> Reset day
                      </button>
                    )}
                    <span className="t-caption text-ink-soft ml-auto">Arrows reorder, × removes</span>
                  </div>
                )}

                <ol className="border-t border-line divide-y divide-line">
                  {stopPois.map((p, i) => {
                    const next = stopPois[i + 1]
                    const leg = route?.legs?.[i]
                    const legUrl = next ? gmapsLegDirections(
                      { lat: p.lat, lng: p.lng, name: p.name },
                      { lat: next.lat, lng: next.lng, name: next.name }
                    ) : null
                    return (
                      <li key={p.id}>
                        <div className="flex items-center">
                          <button onClick={() => onSelectPOI(p.id)}
                            className="flex-1 text-left px-3 py-2.5 flex gap-3 items-center hover:bg-paper transition-colors min-w-0">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full text-white t-label flex items-center justify-center" style={{ background: dayColor, letterSpacing: 0 }}>
                              {i + 1}
                            </span>
                            <PlaceImage poi={p} className="w-11 h-11 rounded-[10px] flex-shrink-0" />
                            <span className="flex-1 min-w-0">
                              <span className="t-h3 flex items-center gap-1.5">
                                <span className="truncate">{p.name}</span>
                                {p.pick && <span className="text-accent-deep flex-shrink-0" title="Girlfriend's pick" aria-label="Girlfriend's pick">♥</span>}
                              </span>
                              <span className="t-caption text-ink-soft block truncate">{p.tag}</span>
                            </span>
                            {!editMode && <ChevronRight size={16} className="text-ink-soft flex-shrink-0" aria-hidden="true" />}
                          </button>

                          {editMode && (
                            <div className="flex-shrink-0 flex items-center pr-1">
                              <button disabled={i === 0} onClick={() => moveStop(trip.id, p.id, -1)}
                                className="icon-btn !w-10 !h-10" aria-label={`Move ${p.name} up`}><ArrowUp size={16} /></button>
                              <button disabled={i === stopPois.length - 1} onClick={() => moveStop(trip.id, p.id, 1)}
                                className="icon-btn !w-10 !h-10" aria-label={`Move ${p.name} down`}><ArrowDown size={16} /></button>
                              <button onClick={() => { if (confirm(`Remove "${p.name}" from this day?`)) removeStop(trip.id, p.id) }}
                                className="icon-btn !w-10 !h-10 is-on" aria-label={`Remove ${p.name} from this day`}><X size={16} /></button>
                            </div>
                          )}
                        </div>
                        {legUrl && !editMode && (
                          <div className="pl-12 pr-3 pb-2.5 -mt-1 t-caption text-ink-soft flex items-center gap-2 flex-wrap">
                            {leg && <span>{formatDuration(leg.durationSeconds)} · {formatKm(leg.distanceMeters)}</span>}
                            <a href={legUrl} {...EXT} className="link">
                              Drive to {next!.name.split('(')[0].trim()}
                            </a>
                          </div>
                        )}
                      </li>
                    )
                  })}
                  {stopPois.length === 0 && (
                    <li className="px-4 py-8 text-center t-body text-ink-soft">
                      No stops yet. Choose Edit, then “Add a stop”.
                    </li>
                  )}
                </ol>

                {!editMode && stopPois.length > 0 && (
                  <div className="p-3 border-t border-line">
                    <button className="btn w-full" onClick={() => { setEditMode(true); setPickerOpen(true) }}>
                      <Plus size={16} /> Add another stop to this day
                    </button>
                  </div>
                )}

                {trip.suggestions && trip.suggestions.length > 0 && (
                  <div className="border-t border-line px-4 py-4">
                    <h3 className="t-label text-ink-soft">Also nearby on {trip.date}</h3>
                    <p className="t-caption text-ink-soft mt-1">Theatre, lookouts, hikes and more. Follow a link to check the live schedule for the dates.</p>
                    <ul className="mt-2 divide-y divide-line">
                      {trip.suggestions.map((s, i) => (
                        <li key={i} className="py-2.5">
                          <span className="flex items-baseline gap-2 flex-wrap">
                            <span className="t-h3">{s.name}</span>
                            <span className="t-label text-ink-soft">{s.kind}</span>
                          </span>
                          <p className="t-caption text-ink-soft mt-0.5">{s.blurb}</p>
                          <span className="flex items-center gap-4 mt-1 t-caption">
                            {s.url && <a href={s.url} {...EXT} className="link">Schedule and info</a>}
                            <a href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=driving`} {...EXT} className="link-soft">Directions</a>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}

      {pickerOpen && activeTrip && (
        <StopPicker
          pois={pois}
          excludeIds={activeExcludeIds}
          dayLabel={`${activeTrip.date} · ${activeTrip.title}`}
          onPick={(id) => { addStop(activeTrip.id, id); setPickerOpen(false) }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  )
}
