import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Compass, Heart, LocateFixed, Search } from 'lucide-react'
import poisData from './data/pois.json'
import { POI, Category } from './types'
import MapView, { TripOverlay } from './components/MapView'
import POIDetail from './components/POIDetail'
import POIList from './components/POIList'
import FilterBar from './components/FilterBar'
import ItineraryPanel from './components/ItineraryPanel'
import TripsPanel from './components/TripsPanel'
import CommandPalette, { PaletteCommand } from './components/CommandPalette'
import { useLocalStorage } from './lib/useLocalStorage'
import { useTrips } from './lib/useTrips'
import { ParkingNode, osrmRoute } from './lib/links'
import { DAY_COLORS } from './lib/dayColors'

type Tab = 'plan' | 'explore' | 'saved'
type SavedSubtab = 'favorites' | 'route'

export default function App() {
  const allPois = poisData as POI[]
  const tripsApi = useTrips()
  const allTrips = tripsApi.trips
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [flyToId, setFlyToId] = useState<string | null>(null)
  const [activeCats, setActiveCats] = useState<Set<Category>>(new Set())
  const [query, setQuery] = useState('')
  const [showFavOnly, setShowFavOnly] = useState(false)
  const [favoritesArr, setFavoritesArr] = useLocalStorage<string[]>('riviera.favs', [])
  const [itineraryIds, setItineraryIds] = useLocalStorage<string[]>('riviera.itinerary', [])
  const [parking, setParking] = useState<ParkingNode[]>([])
  const [routeGeometry, setRouteGeometry] = useState<GeoJSON.LineString | null>(null)
  // Default to 'plan' — that's the answer to "what are we doing today?"
  const [tab, setTab] = useLocalStorage<Tab>('riviera.tab', 'plan')
  const [savedSubtab, setSavedSubtab] = useLocalStorage<SavedSubtab>('riviera.savedSub', 'favorites')
  const [activeTripId, setActiveTripId] = useState<string | null>(null)
  const [drawerCollapsed, setDrawerCollapsed] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [recentIds, setRecentIds] = useLocalStorage<string[]>('riviera.recent', [])
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)

  const favorites = useMemo(() => new Set(favoritesArr), [favoritesArr])
  const itinerarySet = useMemo(() => new Set(itineraryIds), [itineraryIds])

  // Auto-activate today's trip on first load
  useEffect(() => {
    if (activeTripId) return
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const todayTrip = allTrips.find(t => (t as any).iso === iso)
    if (todayTrip) setActiveTripId(todayTrip.id)
  }, [])

  // Filtered list for explore tab
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allPois.filter(p => {
      if (showFavOnly && !favorites.has(p.id)) return false
      if (activeCats.size > 0 && !activeCats.has(p.category)) return false
      if (q && !(p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.tag.toLowerCase().includes(q) || p.section.toLowerCase().includes(q))) return false
      return true
    })
  }, [allPois, query, showFavOnly, favorites, activeCats])

  // Active trip stops as POIs (in order)
  const activeTrip = activeTripId ? allTrips.find(t => t.id === activeTripId) || null : null
  const activeTripPois = useMemo(() => {
    if (!activeTrip) return [] as POI[]
    return activeTrip.stops.map(id => allPois.find(p => p.id === id)).filter((p): p is POI => !!p)
  }, [activeTrip, allPois])
  const tripStopOrder = useMemo(() => {
    if (!activeTrip) return null
    const m = new Map<string, number>()
    activeTripPois.forEach((p, i) => m.set(p.id, i + 1))
    return m
  }, [activeTrip, activeTripPois])

  // OVERVIEW MODE: Plan tab + no day selected → show every day as a colored route
  const overviewMode = tab === 'plan' && !activeTripId
  const [overlayGeoms, setOverlayGeoms] = useState<Record<string, GeoJSON.LineString | null>>({})

  // Build straight-line overlays first (instant), then fetch OSRM to upgrade to roads
  const tripOverlays = useMemo<TripOverlay[] | null>(() => {
    if (!overviewMode) return null
    return allTrips.map((t, i) => {
      const coords: [number, number][] = t.stops
        .map(id => allPois.find(p => p.id === id))
        .filter((p): p is POI => !!p)
        .map(p => [p.lat, p.lng])
      return {
        id: t.id,
        color: DAY_COLORS[i % DAY_COLORS.length],
        coords,
        geometry: overlayGeoms[t.id] || null,
        label: `Day ${i + 1} · ${t.title}`,
      }
    })
  }, [overviewMode, allTrips, allPois, overlayGeoms])

  // Lazy-fetch OSRM road geometry per day (parallel, cached by trip id)
  useEffect(() => {
    if (!overviewMode) return
    let cancelled = false
    allTrips.forEach(async (t) => {
      if (overlayGeoms[t.id] !== undefined) return // already attempted
      const pts = t.stops
        .map(id => allPois.find(p => p.id === id))
        .filter((p): p is POI => !!p)
        .map(p => ({ lat: p.lat, lng: p.lng }))
      if (pts.length < 2) {
        setOverlayGeoms(prev => ({ ...prev, [t.id]: null }))
        return
      }
      const r = await osrmRoute(pts)
      if (cancelled) return
      setOverlayGeoms(prev => ({ ...prev, [t.id]: r?.geometry || null }))
    })
    return () => { cancelled = true }
  }, [overviewMode, allTrips, allPois])

  // POIs to plot on map
  const mapPois = useMemo(() => {
    if (tab === 'plan' && activeTripId) return activeTripPois
    if (tab === 'plan' && !activeTripId) return [] as POI[]  // overview uses colored pins instead
    if (tab === 'saved' && savedSubtab === 'favorites') return allPois.filter(p => favorites.has(p.id))
    if (tab === 'saved' && savedSubtab === 'route') return allPois.filter(p => itinerarySet.has(p.id))
    if (tab === 'explore') return filtered
    return allPois
  }, [tab, savedSubtab, activeTripId, activeTripPois, filtered, allPois, favorites, itinerarySet])

  const selectedPOI = selectedId ? allPois.find(p => p.id === selectedId) || null : null

  function selectPOI(id: string) {
    setSelectedId(id); setFlyToId(id)
    setRecentIds([id, ...recentIds.filter(x => x !== id)].slice(0, 5))
  }
  const closeDetail = useCallback(() => { setSelectedId(null); setParking([]) }, [])
  function goTab(t: Tab) { setTab(t); setDrawerCollapsed(false) }

  // ⌘K / Ctrl+K opens search from anywhere; Esc closes the place panel.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o) }
      else if (e.key === 'Escape' && !e.defaultPrevented) closeDetail()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [closeDetail])

  // A place opened from search may not be among the pins currently drawn; make sure it is on the map.
  function openFromSearch(id: string) {
    const onMap = mapPois.some(p => p.id === id)
    if (!onMap) { setActiveCats(new Set()); setQuery(''); setShowFavOnly(false); goTab('explore') }
    selectPOI(id)
  }

  const commands: PaletteCommand[] = [
    { id: 'go-plan', group: 'Pages', icon: 'plan', label: 'Plan', hint: `${allTrips.length} days, stop by stop`, run: () => { goTab('plan'); setActiveTripId(null) } },
    { id: 'go-explore', group: 'Pages', icon: 'explore', label: 'Explore', hint: `All ${allPois.length} places with filters`, run: () => goTab('explore') },
    { id: 'go-favs', group: 'Pages', icon: 'saved', label: 'Saved · Favourites', hint: `${favoritesArr.length} saved`, run: () => { goTab('saved'); setSavedSubtab('favorites') } },
    { id: 'go-route', group: 'Pages', icon: 'route', label: 'Saved · My route', hint: `${itineraryIds.length} stops`, run: () => { goTab('saved'); setSavedSubtab('route') } },
    { id: 'locate', group: 'Actions', icon: 'locate', label: 'Show my location on the map', run: locateMe },
    ...(query || activeCats.size || showFavOnly
      ? [{ id: 'clear', group: 'Actions' as const, icon: 'filter' as const, label: 'Clear Explore search and filters', run: () => { setQuery(''); setActiveCats(new Set()); setShowFavOnly(false); goTab('explore') } }]
      : []),
  ]
  function toggleCat(c: Category) {
    const next = new Set(activeCats)
    next.has(c) ? next.delete(c) : next.add(c)
    setActiveCats(next)
  }
  function toggleFav(id: string) {
    setFavoritesArr(favoritesArr.includes(id) ? favoritesArr.filter(x => x !== id) : [...favoritesArr, id])
  }
  function addToItinerary(id: string) {
    if (!itineraryIds.includes(id)) setItineraryIds([...itineraryIds, id])
  }
  function removeFromItinerary(id: string) {
    setItineraryIds(itineraryIds.filter(x => x !== id))
    setRouteGeometry(null)
  }
  function locateMe() {
    if (!('geolocation' in navigator)) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  // Switch tab clears trip route on the map (avoid sticky route)
  useEffect(() => {
    if (tab !== 'plan' && tab !== 'saved') setRouteGeometry(null)
  }, [tab])

  // Active day quick-add context for POIDetail
  const activeDayLabel = activeTrip && tab === 'plan' ? `${activeTrip.date} · ${activeTrip.title}` : null
  const inActiveDay = !!(activeTrip && selectedId && activeTrip.stops.includes(selectedId))
  const handleAddToActiveDay = () => {
    if (activeTrip && selectedId) tripsApi.addStop(activeTrip.id, selectedId)
  }
  const handleRemoveFromActiveDay = () => {
    if (activeTrip && selectedId) tripsApi.removeStop(activeTrip.id, selectedId)
  }

  const detailProps = selectedPOI && {
    poi: selectedPOI,
    onClose: closeDetail,
    isFav: favorites.has(selectedPOI.id),
    onToggleFav: () => toggleFav(selectedPOI.id),
    inItinerary: itinerarySet.has(selectedPOI.id),
    onAddToItinerary: () => addToItinerary(selectedPOI.id),
    onRemoveFromItinerary: () => removeFromItinerary(selectedPOI.id),
    onParking: setParking,
    activeDayLabel,
    inActiveDay,
    onAddToActiveDay: handleAddToActiveDay,
    onRemoveFromActiveDay: handleRemoveFromActiveDay,
  }
  const tabName = tab === 'plan' ? 'the plan' : tab === 'explore' ? 'the list' : 'saved places'
  const summary = `21–26 May 2026 · ${allTrips.length}-day plan · ${allPois.length} places`
  const tabsProps = { tab, setTab: goTab, days: allTrips.length, places: allPois.length, saved: favorites.size + itineraryIds.length }

  return (
    <div className={`app ${selectedPOI ? 'has-detail' : ''}`}>
      {/* The map is the background of everything */}
      <div className="map-layer">
        <MapView
          pois={mapPois}
          selectedId={selectedId}
          onSelect={selectPOI}
          favorites={favorites}
          itineraryIds={itineraryIds}
          parking={parking}
          routeGeometry={routeGeometry}
          flyToId={flyToId}
          tripStopOrder={tripStopOrder}
          fitTripBounds={tab === 'plan' && !!activeTripId}
          tripOverlays={tripOverlays}
          fitOverlayBounds={overviewMode}
          userLocation={userLoc}
        />
        <button onClick={locateMe} className="map-btn glass" aria-label="Show my location" title="Show my location">
          <LocateFixed size={20} className={locating ? 'animate-pulse' : ''} />
        </button>
      </div>

      {/* Phone: header on top */}
      <header className="topbar glass flex items-center gap-2 pl-3 pr-1 py-1.5">
        <Mark />
        <div className="flex-1 min-w-0">
          <h1 className="t-h1 truncate">Notre Côte d'Azur</h1>
          <p className="t-caption text-ink-soft truncate">{summary}</p>
        </div>
        <button className="icon-btn" onClick={() => setPaletteOpen(true)} aria-label="Search places, days and actions">
          <Search size={20} />
        </button>
      </header>

      {/* The list panel: left column on desktop, drawer on a phone */}
      <section data-panel className={`panel glass ${drawerCollapsed ? 'is-collapsed' : ''}`} aria-label="Trip planner">
        <button className="sheet-handle-btn" onClick={() => setDrawerCollapsed(!drawerCollapsed)} aria-expanded={!drawerCollapsed}>
          <span className="sheet-handle" />
          <span className="t-caption">{drawerCollapsed ? `Show ${tabName}` : 'Show more of the map'}</span>
        </button>

        <div className="hidden md:block px-5 pt-5">
          <div className="flex items-center gap-3">
            <Mark />
            <div className="min-w-0">
              <h1 className="t-display">Notre Côte d'Azur</h1>
              <p className="t-caption text-ink-soft">21–26 May 2026 · an anniversary trip planner</p>
            </div>
          </div>
          <p className="t-body mt-3">
            A {allTrips.length}-day plan for the French Riviera, {allPois.length} hand-picked places to explore, and a route builder, all on one map.
          </p>
          <button className="search-btn t-caption mt-3" onClick={() => setPaletteOpen(true)}>
            <Search size={16} className="flex-shrink-0" />
            <span className="flex-1">Search places, days and actions</span>
            <kbd>⌘K</kbd>
          </button>
          <nav className="flex mt-2 border-b border-line -mx-5 px-5" aria-label="Sections"><Tabs {...tabsProps} /></nav>
        </div>

        <div className="panel-scroll" key={tab}>
          {tab === 'plan' && (
            <TripsPanel trips={allTrips} pois={allPois}
              activeTripId={activeTripId} onSelectTrip={setActiveTripId}
              onSelectPOI={selectPOI} setRoute={setRouteGeometry}
              addStop={tripsApi.addStop} removeStop={tripsApi.removeStop}
              moveStop={tripsApi.moveStop} resetDay={tripsApi.resetDay}
              isModified={tripsApi.isModified} />
          )}
          {tab === 'explore' && (
            <>
              <FilterBar active={activeCats} toggle={toggleCat} query={query} setQuery={setQuery}
                showFavOnly={showFavOnly} setShowFavOnly={setShowFavOnly} total={allPois.length}
                shown={filtered.length} onOpenSearch={() => setPaletteOpen(true)} />
              <POIList pois={filtered} selectedId={selectedId} onSelect={selectPOI}
                favorites={favorites} onToggleFav={toggleFav} />
            </>
          )}
          {tab === 'saved' && (
            <>
              <div className="sticky top-0 z-10 flex gap-2 px-4 py-3 border-b border-line bg-paper/95 backdrop-blur" role="group" aria-label="Saved">
                <button onClick={() => setSavedSubtab('favorites')} aria-pressed={savedSubtab === 'favorites'}
                  className={`chip ${savedSubtab === 'favorites' ? 'active' : ''}`}>
                  Favourites <span className="tab-count">{favorites.size}</span>
                </button>
                <button onClick={() => setSavedSubtab('route')} aria-pressed={savedSubtab === 'route'}
                  className={`chip ${savedSubtab === 'route' ? 'active' : ''}`}>
                  My route <span className="tab-count">{itineraryIds.length}</span>
                </button>
              </div>
              {savedSubtab === 'favorites' ? (
                <POIList pois={allPois.filter(p => favorites.has(p.id))} selectedId={selectedId}
                  onSelect={selectPOI} favorites={favorites} onToggleFav={toggleFav}
                  empty="No favourites yet. Tap the heart on any place to keep it here." />
              ) : (
                <ItineraryPanel pois={allPois} itineraryIds={itineraryIds}
                  setItineraryIds={setItineraryIds} onSelect={selectPOI} setRoute={setRouteGeometry} />
              )}
            </>
          )}
        </div>
      </section>

      {/* Phone: tab bar at the bottom */}
      <nav className="tabbar glass" aria-label="Sections"><Tabs {...tabsProps} /></nav>

      {/* One place: right column on desktop, sheet on a phone */}
      {detailProps && (
        <aside data-detail className="detail glass" aria-label={detailProps.poi.name}>
          <button className="sheet-handle-btn" onClick={closeDetail} aria-label="Close">
            <span className="sheet-handle" />
          </button>
          <div className="panel-scroll" key={detailProps.poi.id}>
            <POIDetail {...detailProps} />
          </div>
        </aside>
      )}

      {paletteOpen && (
        <CommandPalette pois={allPois} trips={allTrips} recentIds={recentIds} commands={commands}
          onPickPOI={openFromSearch}
          onPickDay={id => { goTab('plan'); setActiveTripId(id) }}
          onFilter={text => { setQuery(text); setActiveCats(new Set()); setShowFavOnly(false); goTab('explore') }}
          onClose={() => setPaletteOpen(false)} />
      )}
    </div>
  )
}

function Mark() {
  return (
    <span className="w-9 h-9 rounded-xl bg-accent text-white flex items-center justify-center flex-shrink-0" aria-hidden="true">
      <Heart size={18} fill="currentColor" />
    </span>
  )
}

function Tabs({ tab, setTab, days, places, saved }: {
  tab: Tab; setTab: (t: Tab) => void; days: number; places: number; saved: number
}) {
  const items: [Tab, string, number, React.ReactNode][] = [
    ['plan', 'Plan', days, <CalendarDays size={18} key="i" />],
    ['explore', 'Explore', places, <Compass size={18} key="i" />],
    ['saved', 'Saved', saved, <Heart size={18} key="i" />],
  ]
  return (
    <>
      {items.map(([t, label, count, icon]) => (
        <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined} className="tab">
          {icon}
          <span>{label} <span className="tab-count">{count}</span></span>
        </button>
      ))}
    </>
  )
}
