import { useEffect, useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { POI, CATEGORY_META, Category } from '../types'
import { PlaceImage } from './ui'

interface Props {
  pois: POI[]
  excludeIds: Set<string>
  dayLabel: string
  onPick: (id: string) => void
  onClose: () => void
}

export default function StopPicker({ pois, excludeIds, dayLabel, onPick, onClose }: Props) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')

  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    return pois
      .filter(p => !excludeIds.has(p.id))
      .filter(p => cat === 'all' || p.category === cat)
      .filter(p => !term || p.name.toLowerCase().includes(term) || p.tag.toLowerCase().includes(term) || p.description.toLowerCase().includes(term))
      .slice(0, 60)
  }, [pois, excludeIds, q, cat])

  const cats = useMemo(() => {
    const present = new Set(pois.map(p => p.category))
    return Array.from(present)
  }, [pois])

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[90] bg-ink/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Add a stop to ${dayLabel}`}
        className="glass !bg-paper w-full sm:max-w-lg rounded-t-[20px] sm:rounded-[20px] max-h-[85vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}>
        <div className="pl-4 pr-2 py-2 border-b border-line flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="t-label text-accent-deep">Add a stop to</div>
            <div className="t-h2 truncate">{dayLabel}</div>
          </div>
          <button onClick={onClose} className="icon-btn" aria-label="Close"><X size={20} /></button>
        </div>

        <div className="px-4 py-3 border-b border-line">
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by name, area or tag"
            aria-label="Search places to add"
            className="w-full min-h-[44px] px-3 t-body bg-card border border-line rounded-xl focus:outline-none focus:border-accent"
          />
          <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
            <button onClick={() => setCat('all')} aria-pressed={cat === 'all'} className={`chip ${cat === 'all' ? 'active' : ''}`}>All</button>
            {cats.map(c => (
              <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`chip ${cat === c ? 'active' : ''}`}>
                <span aria-hidden="true">{CATEGORY_META[c].emoji}</span> {CATEGORY_META[c].label}
              </button>
            ))}
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto divide-y divide-line">
          {results.length === 0 && (
            <li className="text-center t-body text-ink-soft py-10">No matches. Try another search.</li>
          )}
          {results.map(p => {
            const meta = CATEGORY_META[p.category]
            return (
              <li key={p.id}>
                <button onClick={() => onPick(p.id)}
                  className="w-full text-left px-4 py-2.5 flex gap-3 items-center hover:bg-card transition-colors">
                  <PlaceImage poi={p} className="w-12 h-12 rounded-[10px] flex-shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="t-h3 block truncate">{p.name}</span>
                    <span className="t-caption text-ink-soft block truncate">{meta.label} · {p.tag}</span>
                  </span>
                  <Plus size={18} className="text-accent-deep flex-shrink-0" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
