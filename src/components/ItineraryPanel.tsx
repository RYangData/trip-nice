import { useState } from 'react'
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { POI, CATEGORY_META } from '../types'
import { osrmRoute, formatDuration, formatKm, RouteResult } from '../lib/links'
import { GripVertical, X } from 'lucide-react'
import { Cta } from './ui'

interface Props {
  pois: POI[]
  itineraryIds: string[]
  setItineraryIds: (ids: string[]) => void
  onSelect: (id: string) => void
  setRoute: (g: GeoJSON.LineString | null) => void
}

function SortableItem({ poi, idx, onRemove, onSelect }: { poi: POI; idx: number; onRemove: () => void; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: poi.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }
  const meta = CATEGORY_META[poi.category]
  return (
    <div ref={setNodeRef} style={style} className="card flex items-center gap-1 p-1">
      <button {...attributes} {...listeners} className="drag-handle icon-btn" aria-label={`Drag to reorder ${poi.name}`}><GripVertical size={18} /></button>
      <span className="w-6 h-6 rounded-full bg-accent text-white t-label flex items-center justify-center flex-shrink-0" style={{ letterSpacing: 0 }}>{idx + 1}</span>
      <button onClick={onSelect} className="flex-1 text-left min-w-0 py-1.5 pl-1.5">
        <span className="t-h3 block truncate"><span aria-hidden="true">{meta.emoji}</span> {poi.name}</span>
        <span className="t-caption text-ink-soft block truncate">{poi.tag}</span>
      </button>
      <button onClick={onRemove} className="icon-btn" aria-label={`Remove ${poi.name} from my route`}><X size={18} /></button>
    </div>
  )
}

export default function ItineraryPanel(props: Props) {
  const [route, setRouteState] = useState<RouteResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const items = props.itineraryIds.map(id => props.pois.find(p => p.id === id)).filter(Boolean) as POI[]

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return
    const oldIdx = props.itineraryIds.indexOf(e.active.id as string)
    const newIdx = props.itineraryIds.indexOf(e.over.id as string)
    props.setItineraryIds(arrayMove(props.itineraryIds, oldIdx, newIdx))
  }

  async function buildRoute() {
    setErr(''); setLoading(true)
    const r = await osrmRoute(items.map(p => ({ lat: p.lat, lng: p.lng })))
    setLoading(false)
    if (!r) { setErr('Could not compute route'); return }
    setRouteState(r); props.setRoute(r.geometry)
  }

  function clearRoute() {
    setRouteState(null); props.setRoute(null)
  }

  function clearAll() {
    props.setItineraryIds([]); clearRoute()
  }

  function googleMapsMultiStop() {
    if (items.length < 2) return ''
    const origin = `${items[0].lat},${items[0].lng}`
    const dest = `${items[items.length - 1].lat},${items[items.length - 1].lng}`
    const waypoints = items.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|')
    const u = `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${origin}&destination=${dest}` +
      (waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : '')
    return u
  }

  const stopsLabel = `${items.length} stop${items.length === 1 ? '' : 's'}`

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="t-h1">Our itinerary</h2>
        <span className="t-caption text-ink-soft">{stopsLabel}</span>
      </div>
      {items.length === 0 ? (
        <p className="t-body text-ink-soft py-8 text-center">
          Nothing here yet. Open any place and choose <strong className="text-ink">Add to my route</strong>;
          then drag the stops into order and get the total drive time.
        </p>
      ) : (
        <>
          {items.length >= 2 && (
            route ? (
              <div className="space-y-2">
                <Cta className="w-full" href={googleMapsMultiStop()} label="Open the route in Google Maps"
                  win={`Drive ${stopsLabel} · ${formatDuration(route.durationSeconds)}`} />
                <p className="t-caption text-ink-soft">
                  <strong className="text-ink">{formatDuration(route.durationSeconds)} · {formatKm(route.distanceMeters)}</strong> by the fastest roads (OSRM). Allow extra for parking and coffee.
                  {' '}<button className="link-soft" onClick={clearRoute}>Hide route</button>
                </p>
              </div>
            ) : (
              <button className="btn btn-primary w-full" onClick={buildRoute} disabled={loading}>
                {loading ? 'Working out the drive…' : 'Work out the drive between stops'}
              </button>
            )
          )}
          {err && <p className="t-caption text-accent-deep" role="alert">{err}</p>}

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={props.itineraryIds} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {items.map((p, i) => (
                  <SortableItem key={p.id} poi={p} idx={i}
                    onSelect={() => props.onSelect(p.id)}
                    onRemove={() => props.setItineraryIds(props.itineraryIds.filter(id => id !== p.id))} />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <button className="btn btn-quiet mx-auto flex" onClick={clearAll}>Clear itinerary</button>
        </>
      )}
    </div>
  )
}
