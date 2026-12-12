import { Heart, Search, X } from 'lucide-react'
import { Category, CATEGORY_META } from '../types'

interface Props {
  active: Set<Category>
  toggle: (c: Category) => void
  query: string
  setQuery: (q: string) => void
  showFavOnly: boolean
  setShowFavOnly: (b: boolean) => void
  total: number
  shown: number
  onOpenSearch: () => void
}

const ORDER: Category[] = ['stay', 'coast', 'village', 'culture', 'scenic', 'garden', 'nature',
  'dining', 'cafe', 'bakery', 'local-food', 'michelin', 'pho']

export default function FilterBar(props: Props) {
  const filtered = props.shown !== props.total
  return (
    <div className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
      <div className="px-4 pt-3 pb-2 flex items-center gap-2">
        <button className="search-btn t-caption" onClick={props.onOpenSearch}>
          <Search size={16} className="flex-shrink-0" />
          <span className="flex-1 truncate">
            {props.query ? <>Showing matches for <strong className="text-ink">“{props.query}”</strong></> : `Search ${props.total} places`}
          </span>
          <kbd className="hidden md:inline">⌘K</kbd>
        </button>
        {props.query && (
          <button className="icon-btn" onClick={() => props.setQuery('')} aria-label="Clear search">
            <X size={18} />
          </button>
        )}
        <button
          onClick={() => props.setShowFavOnly(!props.showFavOnly)}
          aria-pressed={props.showFavOnly}
          aria-label="Show favourites only"
          title="Show favourites only"
          className={`icon-btn border border-line bg-card ${props.showFavOnly ? 'is-on' : ''}`}>
          <Heart size={18} fill={props.showFavOnly ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="px-4 pb-2 flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Filter by category">
        <button
          className={`chip ${props.active.size === 0 ? 'active' : ''}`}
          aria-pressed={props.active.size === 0}
          onClick={() => ORDER.forEach(c => props.active.has(c) && props.toggle(c))}>
          All
        </button>
        {ORDER.map(c => {
          const m = CATEGORY_META[c]
          const isOn = props.active.has(c)
          return (
            <button key={c} onClick={() => props.toggle(c)} aria-pressed={isOn} className={`chip ${isOn ? 'active' : ''}`}>
              <span aria-hidden="true">{m.emoji}</span> {m.label}
            </button>
          )
        })}
      </div>
      <p className="px-4 pb-2 t-caption text-ink-soft" aria-live="polite">
        {filtered ? `${props.shown} of ${props.total} places, on the list and the map` : `All ${props.total} places, on the list and the map`}
      </p>
    </div>
  )
}
