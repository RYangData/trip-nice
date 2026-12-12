import { useEffect, useState } from 'react'
import { POI, CATEGORY_META } from '../types'
import {
  gmapsLink, gmapsDirections, appleMapsLink, wazeLink,
  youtubeSearchLink, instagramReelEmbedSrc, instagramSearchLink,
  theforkSearchLink, tripadvisorSearchLink,
  fetchParkingNearby, ParkingNode, formatKm, osrmRoute, formatDuration, RouteResult
} from '../lib/links'
import { Check, Heart, Minus, Plus, X } from 'lucide-react'
import { PlaceImage, Cta, EXT, Hidden } from './ui'

interface Props {
  poi: POI
  onClose: () => void
  isFav: boolean
  onToggleFav: () => void
  inItinerary: boolean
  onAddToItinerary: () => void
  onRemoveFromItinerary: () => void
  onParking: (nodes: ParkingNode[]) => void
  // Active trip-day quick-add (optional; only set when Plan tab has a day open)
  activeDayLabel?: string | null
  inActiveDay?: boolean
  onAddToActiveDay?: () => void
  onRemoveFromActiveDay?: () => void
}

const FOOD_CATS = new Set(['dining', 'cafe', 'bakery', 'local-food', 'michelin', 'pho'])

export default function POIDetail(props: Props) {
  const { poi } = props
  const [parkingLoading, setParkingLoading] = useState(false)
  const [parkingCount, setParkingCount] = useState<number | null>(null)
  const [parkingFailed, setParkingFailed] = useState(false)
  const [routeFromMe, setRouteFromMe] = useState<RouteResult | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState('')

  useEffect(() => {
    setParkingCount(null); setParkingFailed(false); setRouteFromMe(null); setRouteError('')
  }, [poi.id])

  const isFood = FOOD_CATS.has(poi.category)
  const isStay = poi.category === 'stay'
  const cityHint = (poi.name.match(/\(([^)]+)\)/)?.[1]) || ''

  async function loadParking() {
    setParkingLoading(true)
    setParkingFailed(false)
    const nodes = await fetchParkingNearby(poi.lat, poi.lng, 600)
    setParkingLoading(false)
    if (!nodes) { setParkingFailed(true); return }
    setParkingCount(nodes.length)
    props.onParking(nodes)
  }

  async function driveFromHere() {
    setRouteError('')
    if (!('geolocation' in navigator)) { setRouteError('Geolocation not available'); return }
    setRouteLoading(true)
    navigator.geolocation.getCurrentPosition(async pos => {
      const r = await osrmRoute([
        { lat: pos.coords.latitude, lng: pos.coords.longitude },
        { lat: poi.lat, lng: poi.lng }
      ])
      setRouteLoading(false)
      if (!r) { setRouteError('Could not compute route'); return }
      setRouteFromMe(r)
    }, err => { setRouteLoading(false); setRouteError(err.message) }, { timeout: 10000 })
  }

  const reelEmbed = poi.reel ? instagramReelEmbedSrc(poi.reel) : null
  const meta = CATEGORY_META[poi.category]

  const shortName = poi.name.replace(/\s*\([^)]*\)\s*/g, ' ').split(' — ')[0].trim()

  return (
    <div className="flex flex-col">
      {/* Photo (or a plain placeholder when no real photo of the place exists) */}
      <div className="relative">
        <PlaceImage poi={poi} large className={`w-full ${poi.image ? 'h-52 sm:h-60' : 'h-24'}`} />
        <button onClick={props.onClose} aria-label="Close"
          className="icon-btn glass absolute top-3 left-3 !text-ink">
          <X size={20} />
        </button>
        <button onClick={props.onToggleFav} aria-pressed={props.isFav}
          aria-label={props.isFav ? 'Remove from favourites' : 'Save to favourites'}
          title={props.isFav ? 'Remove from favourites' : 'Save to favourites'}
          className={`icon-btn glass absolute top-3 right-3 ${props.isFav ? 'is-on' : '!text-ink'}`}>
          <Heart size={20} fill={props.isFav ? 'currentColor' : 'none'} />
        </button>
      </div>
      {poi.credit && (
        <p className="px-5 pt-1.5 t-caption text-ink-soft">
          Photo: {poi.credit.author},{' '}
          {poi.credit.licenceUrl
            ? <a className="link-soft" href={poi.credit.licenceUrl} {...EXT}>{poi.credit.licence}</a>
            : poi.credit.licence}
          , via <a className="link-soft" href={poi.credit.source} {...EXT}>Wikimedia Commons</a>
        </p>
      )}

      {/* Name, then what you can do, then what there is to know */}
      <div className="px-5 pt-4">
        <p className="t-label text-ink-soft"><span aria-hidden="true">{meta.emoji}</span> {meta.label} · {poi.tag}</p>
        <h2 className="t-display mt-1.5">{poi.name}</h2>
        {poi.pick && (
          <p className="t-h3 text-accent-deep mt-2">♥ {(poi.pickNote || "Girlfriend's pick").replace(/\s*💕/, '')}</p>
        )}
      </div>

      <div className="px-5 pt-4">
        <Cta className="w-full" href={gmapsDirections(poi.lat, poi.lng, poi.name)} label="Directions in Google Maps"
          win={routeFromMe
            ? `${formatDuration(routeFromMe.durationSeconds)} · ${formatKm(routeFromMe.distanceMeters)} from you`
            : `Navigate to ${shortName}`} />
        <div className="mt-2 flex items-center justify-center gap-4 t-caption">
          <a className="link-soft" {...EXT} href={appleMapsLink(poi.lat, poi.lng, poi.name)}>Apple Maps</a>
          <a className="link-soft" {...EXT} href={wazeLink(poi.lat, poi.lng)}>Waze</a>
          <a className="link-soft" {...EXT} href={gmapsLink(poi.lat, poi.lng, poi.name)}>Pin on Google Maps</a>
        </div>
      </div>

      <div className="px-5 pt-3 space-y-2">
        {props.activeDayLabel && props.onAddToActiveDay && props.onRemoveFromActiveDay && (
          <button className="btn w-full"
            onClick={props.inActiveDay ? props.onRemoveFromActiveDay : props.onAddToActiveDay}>
            {props.inActiveDay
              ? <><Check size={16} className="flex-shrink-0" /><span className="truncate">In {props.activeDayLabel} · remove</span></>
              : <><Plus size={16} className="flex-shrink-0" /><span className="truncate">Add to {props.activeDayLabel}</span></>}
          </button>
        )}
        {props.inItinerary ? (
          <button className="btn w-full" onClick={props.onRemoveFromItinerary}><Minus size={16} /> Remove from my route</button>
        ) : (
          <button className="btn w-full" onClick={props.onAddToItinerary}><Plus size={16} /> Add to my route</button>
        )}
      </div>

      <div className="px-5 pt-4">
        <p className="t-body">{poi.description}</p>
        {poi.masked && (
          <p className="flex flex-wrap gap-2 mt-2">
            {poi.masked.map(m => <Hidden key={m} what={m} />)}
          </p>
        )}
        {poi.masked && <p className="t-caption text-ink-soft mt-1.5">The pin and directions point to the town, not the building.</p>}
        {poi.url && (
          <a href={poi.url} {...EXT} className="link t-caption inline-block mt-2">Official site or booking</a>
        )}
      </div>

      <div className="px-5 pt-4 space-y-2">
        <div className="card p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="t-label text-ink-soft">Driving from your location</div>
            {routeFromMe ? (
              <div className="t-h2 mt-0.5">{formatDuration(routeFromMe.durationSeconds)} · {formatKm(routeFromMe.distanceMeters)}</div>
            ) : routeError ? (
              <div className="t-caption text-accent-deep mt-0.5" role="alert">{routeError}</div>
            ) : (
              <div className="t-caption text-ink-soft mt-0.5">Uses your browser location and OSRM routing</div>
            )}
          </div>
          <button className="btn flex-shrink-0" onClick={driveFromHere} disabled={routeLoading}>
            {routeLoading ? 'Working…' : 'Compute'}
          </button>
        </div>

        <div className="card p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="t-label text-ink-soft">Nearby parking</div>
            <div className="t-caption text-ink-soft mt-0.5" aria-live="polite">
              {parkingFailed ? 'The OpenStreetMap lookup is busy. Try again in a moment.' :
                parkingCount === null ? 'Within 600 m, from OpenStreetMap' :
                parkingCount === 0 ? 'None found within 600 m' :
                `${parkingCount} car park${parkingCount === 1 ? '' : 's'} marked on the map`}
            </div>
          </div>
          <button className="btn flex-shrink-0" onClick={loadParking} disabled={parkingLoading}>
            {parkingLoading ? 'Looking…' : parkingFailed ? 'Retry' : 'Find'}
          </button>
        </div>
      </div>

      {/* Booking and media links */}
      <div className="px-5 pt-4 pb-6">
        <div className="t-label text-ink-soft mb-2">{isFood ? 'Book or look it up' : isStay ? 'Look it up' : 'See more'}</div>
        <div className="flex flex-wrap gap-2">
          {isFood && <a className="btn" {...EXT} href={theforkSearchLink(poi.name, cityHint)}>TheFork</a>}
          {isStay && <a className="btn" {...EXT} href={`https://www.booking.com/searchresults.html?ss=${encodeURIComponent(poi.name)}`}>Booking.com</a>}
          {isStay && <a className="btn" {...EXT} href={`https://www.airbnb.com/s/${encodeURIComponent(poi.name)}`}>Airbnb</a>}
          {(isFood || isStay) && <a className="btn" {...EXT} href={tripadvisorSearchLink(poi.name)}>Tripadvisor</a>}
          {!reelEmbed && <a className="btn" {...EXT} href={instagramSearchLink(poi.name)}>Instagram</a>}
          <a className="btn" {...EXT} href={youtubeSearchLink(poi.name)}>YouTube</a>
        </div>

        {reelEmbed && (
          <div className="mt-4">
            <div className="t-label text-ink-soft mb-2">Instagram reel</div>
            <div className="card overflow-hidden">
              <iframe
                src={reelEmbed}
                className="w-full block"
                style={{ height: 540, border: 0 }}
                allow="encrypted-media"
                allowFullScreen
                loading="lazy"
                title={`Instagram reel: ${poi.name}`}
              />
            </div>
            <a className="link-soft t-caption mt-1.5 inline-block" href={poi.reel} {...EXT}>Open on Instagram</a>
          </div>
        )}
      </div>
    </div>
  )
}
