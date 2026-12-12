import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Clock, Compass, CornerDownLeft, Heart, LocateFixed, Route, Search, SlidersHorizontal } from 'lucide-react'
import { POI, CATEGORY_META } from '../types'
import { TripDay } from './TripsPanel'
import { DAY_COLORS } from '../lib/dayColors'

export interface PaletteCommand { id: string; label: string; hint?: string; group: 'Pages' | 'Actions'; icon: 'plan' | 'explore' | 'saved' | 'route' | 'locate' | 'filter'; run: () => void }

interface Props {
  pois: POI[]
  trips: TripDay[]
  recentIds: string[]
  commands: PaletteCommand[]
  onPickPOI: (id: string) => void
  onPickDay: (id: string) => void
  onFilter: (query: string) => void
  onClose: () => void
}

interface Row { key: string; group: string; label: string; hint?: string; icon: React.ReactNode; run: () => void }

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Small fuzzy score: whole-phrase and word-start matches rank first, then letters in order. 0 = no match. */
function fuzzy(needle: string, hay: string): number {
  if (!needle) return 1
  const i = hay.indexOf(needle)
  if (i === 0) return 100
  if (i > 0) return /[^a-z0-9]/.test(hay[i - 1]) ? 80 : 60
  let h = 0, run = 0, score = 0
  for (const ch of needle) {
    const at = hay.indexOf(ch, h)
    if (at < 0) return 0
    run = at === h ? run + 1 : 0
    score += 1 + run
    h = at + 1
  }
  return Math.min(40, score)
}

const ICONS = {
  plan: <CalendarDays size={18} />, explore: <Compass size={18} />, saved: <Heart size={18} />,
  route: <Route size={18} />, locate: <LocateFixed size={18} />, filter: <SlidersHorizontal size={18} />,
}

export default function CommandPalette(props: Props) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement | null>(null)
  const openerRef = useRef<Element | null>(null)

  useEffect(() => {
    openerRef.current = document.activeElement
    return () => { (openerRef.current as HTMLElement | null)?.focus?.() }
  }, [])

  const rows = useMemo<Row[]>(() => {
    const term = fold(q.trim())
    const placeRow = (p: POI, group: string): Row => ({
      key: `${group}-${p.id}`, group, label: p.name, hint: `${CATEGORY_META[p.category].label} · ${p.tag}`,
      icon: <span aria-hidden="true">{p.emoji}</span>, run: () => props.onPickPOI(p.id),
    })
    const dayRows = props.trips.map((t, i): Row & { score: number } => ({
      key: `day-${t.id}`, group: 'Days', label: `Day ${i + 1} · ${t.title}`, hint: `${t.date} · ${t.stops.length} stops`,
      icon: <span className="w-2.5 h-2.5 rounded-full" style={{ background: DAY_COLORS[i % DAY_COLORS.length] }} aria-hidden="true" />,
      run: () => props.onPickDay(t.id),
      score: fuzzy(term, fold(`day ${i + 1} ${t.title} ${t.date} ${t.subtitle}`)),
    }))
    const cmdRows = props.commands.map((c): Row & { score: number } => ({
      key: c.id, group: c.group, label: c.label, hint: c.hint, icon: ICONS[c.icon], run: c.run,
      score: fuzzy(term, fold(`${c.label} ${c.hint || ''}`)),
    }))

    if (!term) {
      const recent = props.recentIds.map(id => props.pois.find(p => p.id === id)).filter((p): p is POI => !!p).map(p => ({ ...placeRow(p, 'Recent'), icon: <Clock size={18} /> }))
      return [...recent, ...cmdRows.filter(r => r.group === 'Pages'), ...cmdRows.filter(r => r.group === 'Actions'), ...dayRows]
    }

    const places = props.pois
      .map(p => ({ p, score: Math.max(fuzzy(term, fold(p.name)), fuzzy(term, fold(`${p.tag} ${p.section} ${CATEGORY_META[p.category].label}`)) * 0.6) }))
      .filter(x => x.score >= 12)
      .sort((a, b) => b.score - a.score)
    // Same test the Explore list uses, so the count in this row is what the map will show.
    const raw = q.trim().toLowerCase()
    const listMatches = props.pois.filter(p => p.name.toLowerCase().includes(raw) || p.description.toLowerCase().includes(raw) || p.tag.toLowerCase().includes(raw) || p.section.toLowerCase().includes(raw)).length
    const filterRow: Row[] = listMatches > 0 ? [{
      key: 'filter', group: 'Actions', label: `Show all ${listMatches} matches for “${q.trim()}” on the map`, hint: 'Filters the Explore list and its pins',
      icon: ICONS.filter, run: () => props.onFilter(q.trim()),
    }] : []
    return [
      ...places.slice(0, 8).map(x => placeRow(x.p, 'Places')),
      ...dayRows.filter(r => r.score >= 12),
      ...cmdRows.filter(r => r.group === 'Pages' && r.score >= 12),
      ...filterRow,
      ...cmdRows.filter(r => r.group === 'Actions' && r.score >= 12),
    ]
  }, [q, props.pois, props.trips, props.recentIds, props.commands])

  useEffect(() => { setActive(0) }, [q])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(rows.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); const r = rows[active]; if (r) { r.run(); props.onClose() } }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); props.onClose() }
    else if (e.key === 'Tab') { e.preventDefault() }
  }

  let lastGroup = ''
  return (
    <div className="palette-backdrop" onClick={props.onClose}>
      <div className="palette glass" role="dialog" aria-modal="true" aria-label="Search places, days and actions"
        onClick={e => e.stopPropagation()} onKeyDown={onKey}>
        <div className="flex items-center gap-2 px-4 border-b border-line">
          <Search size={18} className="text-ink-soft flex-shrink-0" aria-hidden="true" />
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search places, days, actions"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"
            aria-activedescendant={rows[active] ? `pal-${rows[active].key}` : undefined}
            aria-label="Search"
            className="flex-1 min-w-0 h-14 bg-transparent t-body focus:outline-none placeholder:text-ink-soft"
          />
          <button className="t-label text-ink-soft min-w-[44px] min-h-[44px] flex items-center justify-center" onClick={props.onClose} aria-label="Close search"><kbd>Esc</kbd></button>
        </div>

        <div id="palette-list" role="listbox" aria-label="Results" ref={listRef} className="flex-1 overflow-y-auto py-1">
          {rows.length === 0 && (
            <p className="px-4 py-8 text-center t-body text-ink-soft">Nothing matches “{q.trim()}”. Try a town, a dish or a day.</p>
          )}
          {rows.map((r, i) => {
            const header = r.group !== lastGroup
            lastGroup = r.group
            return (
              <div key={r.key}>
                {header && <div className="t-label text-ink-soft px-4 pt-3 pb-1" role="presentation">{r.group}</div>}
                <button id={`pal-${r.key}`} role="option" aria-selected={i === active} tabIndex={-1}
                  className="palette-row" onMouseMove={() => setActive(i)} onClick={() => { r.run(); props.onClose() }}>
                  <span className="w-6 flex items-center justify-center text-ink-soft flex-shrink-0">{r.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="t-h3 block truncate">{r.label}</span>
                    {r.hint && <span className="t-caption text-ink-soft block truncate">{r.hint}</span>}
                  </span>
                  {i === active && <CornerDownLeft size={16} className="text-accent-deep flex-shrink-0 hidden md:block" aria-hidden="true" />}
                </button>
              </div>
            )
          })}
        </div>

        <div className="hidden md:flex items-center gap-4 px-4 py-2 border-t border-line t-caption text-ink-soft">
          <span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
          <span className="ml-auto"><kbd>⌘K</kbd> or <kbd>Ctrl K</kbd> from anywhere</span>
        </div>
      </div>
    </div>
  )
}
