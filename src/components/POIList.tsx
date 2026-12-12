import { Heart } from 'lucide-react'
import { POI, CATEGORY_META } from '../types'
import { PlaceImage } from './ui'

interface Props {
  pois: POI[]
  selectedId: string | null
  onSelect: (id: string) => void
  favorites: Set<string>
  onToggleFav: (id: string) => void
  empty?: string
}

export default function POIList(props: Props) {
  return (
    <ul className="divide-y divide-line">
      {props.pois.map(p => {
        const meta = CATEGORY_META[p.category]
        const isFav = props.favorites.has(p.id)
        return (
          <li key={p.id} className={`flex items-center transition-colors ${props.selectedId === p.id ? 'bg-accent-tint' : 'hover:bg-card'}`}>
            <button onClick={() => props.onSelect(p.id)} className="flex-1 min-w-0 text-left flex gap-3 py-3 pl-4">
              <PlaceImage poi={p} className="w-14 h-14 rounded-[10px] flex-shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="t-caption" aria-hidden="true">{meta.emoji}</span>
                  <span className="t-h3 truncate">{p.name}</span>
                  {p.pick && <span className="pill t-label flex-shrink-0">Her pick</span>}
                </span>
                <span className="t-caption text-ink-soft block truncate">{meta.label} · {p.tag}</span>
                <span className="t-caption text-ink-soft line-clamp-1 mt-0.5">{p.description}</span>
              </span>
            </button>
            <button
              onClick={() => props.onToggleFav(p.id)}
              aria-pressed={isFav}
              aria-label={isFav ? `Remove ${p.name} from favourites` : `Save ${p.name} to favourites`}
              className={`icon-btn mr-1 ${isFav ? 'is-on' : ''}`}>
              <Heart size={20} fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </li>
        )
      })}
      {props.pois.length === 0 && (
        <li className="px-6 py-10 text-center t-body text-ink-soft">{props.empty || 'No places match these filters.'}</li>
      )}
    </ul>
  )
}
