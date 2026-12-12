import { useEffect, useState } from 'react'
import seedTrips from '../data/trips.json'
import { TripDay } from '../components/TripsPanel'

const KEY = 'riviera.trips.v1'

/**
 * Trips with localStorage persistence.
 * Seeds from trips.json on first load; user edits override.
 * Keeps the original (seed) so each day can be individually reset.
 */
export function useTrips() {
  const [trips, setTrips] = useState<TripDay[]>(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length === (seedTrips as TripDay[]).length) return parsed
      }
    } catch {}
    return seedTrips as TripDay[]
  })

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(trips)) } catch {}
  }, [trips])

  function updateTrip(tripId: string, updater: (t: TripDay) => TripDay) {
    setTrips(prev => prev.map(t => (t.id === tripId ? updater(t) : t)))
  }

  function addStop(tripId: string, poiId: string, atIndex?: number) {
    updateTrip(tripId, t => {
      if (t.stops.includes(poiId)) return t
      const stops = [...t.stops]
      if (atIndex == null || atIndex >= stops.length) stops.push(poiId)
      else stops.splice(atIndex, 0, poiId)
      return { ...t, stops }
    })
  }

  function removeStop(tripId: string, poiId: string) {
    updateTrip(tripId, t => ({ ...t, stops: t.stops.filter(id => id !== poiId) }))
  }

  function moveStop(tripId: string, poiId: string, dir: -1 | 1) {
    updateTrip(tripId, t => {
      const i = t.stops.indexOf(poiId)
      if (i < 0) return t
      const j = i + dir
      if (j < 0 || j >= t.stops.length) return t
      const stops = [...t.stops]
      ;[stops[i], stops[j]] = [stops[j], stops[i]]
      return { ...t, stops }
    })
  }

  function reorderStops(tripId: string, newStops: string[]) {
    updateTrip(tripId, t => ({ ...t, stops: newStops }))
  }

  function renameDay(tripId: string, title: string, subtitle?: string) {
    updateTrip(tripId, t => ({ ...t, title, subtitle: subtitle ?? t.subtitle }))
  }

  function resetDay(tripId: string) {
    const seed = (seedTrips as TripDay[]).find(t => t.id === tripId)
    if (!seed) return
    setTrips(prev => prev.map(t => (t.id === tripId ? seed : t)))
  }

  function resetAll() {
    setTrips(seedTrips as TripDay[])
  }

  function isModified(tripId: string): boolean {
    const seed = (seedTrips as TripDay[]).find(t => t.id === tripId)
    const cur = trips.find(t => t.id === tripId)
    if (!seed || !cur) return false
    return JSON.stringify(seed) !== JSON.stringify(cur)
  }

  return { trips, addStop, removeStop, moveStop, reorderStops, renameDay, resetDay, resetAll, isModified }
}
