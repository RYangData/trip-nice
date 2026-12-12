import { ArrowRight } from 'lucide-react'
import { POI, CATEGORY_META } from '../types'

/** A place's stored photograph, or a neutral placeholder when no real photo of it exists. Never a stand-in. */
export function PlaceImage({ poi, className = '', large = false }: { poi: POI; className?: string; large?: boolean }) {
  const src = large ? poi.image : poi.thumb || poi.image
  return (
    <span className={`ph ${className}`} aria-hidden={large ? undefined : true}>
      {src
        ? <img src={src} alt={large ? poi.name : ''} loading="lazy" decoding="async" />
        : <span className={large ? 'text-4xl' : 'text-xl'} title={`No photo of ${poi.name}`}>{CATEGORY_META[poi.category].emoji}</span>}
    </span>
  )
}

/** Primary call to action: shows the action at rest and the outcome on hover or keyboard focus. */
export function Cta({ href, label, win, className = '' }: { href: string; label: string; win: string; className?: string }) {
  return (
    <a className={`cta ${className}`} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label}: ${win}`}>
      <span className="cta-do"><span>{label}</span></span>
      <span className="cta-win" aria-hidden="true"><span>{win}</span><ArrowRight size={16} className="cta-arrow flex-shrink-0" /></span>
    </a>
  )
}

/** A private value that was removed from the data. The real value is not in the app; this only marks the gap. */
export function Hidden({ what }: { what: string }) {
  return (
    <span className="hidden-chip t-caption" aria-label={`${what}: hidden for privacy`}>
      <span className="hidden-bar" aria-hidden="true" />
      <span aria-hidden="true">{what} hidden</span>
    </span>
  )
}

export const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const
