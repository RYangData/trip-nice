export type Category =
  | 'coast' | 'village' | 'culture' | 'nature' | 'dining'
  | 'scenic' | 'garden' | 'cafe' | 'bakery' | 'local-food'
  | 'michelin' | 'pho' | 'stay' | 'experience' | 'other'

export interface PhotoCredit {
  author: string
  licence: string
  licenceUrl: string
  source: string
  file: string
}

export interface POI {
  id: string
  name: string
  section: string
  category: Category
  emoji: string
  lat: number
  lng: number
  tag: string
  description: string
  /** Path to a photo stored in public/photos, or '' when no real photo of the place was found */
  image: string
  thumb?: string
  credit?: PhotoCredit
  /** Private details removed from the data (e.g. "Street address"); shown as deliberately hidden */
  masked?: string[]
  source: string
  reel: string
  url?: string
  /** Curated "must-do" pick — gets a heart badge on map and list */
  pick?: boolean
  pickNote?: string
}

export const CATEGORY_META: Record<Category, { label: string; color: string; emoji: string }> = {
  coast:        { label: 'Coastal', color: '#0ea5e9', emoji: '🌊' },
  village:      { label: 'Villages', color: '#f59e0b', emoji: '🏘️' },
  culture:      { label: 'Culture', color: '#8b5cf6', emoji: '🎨' },
  nature:       { label: 'Nature', color: '#10b981', emoji: '🏞️' },
  scenic:       { label: 'Scenic Drives', color: '#ef4444', emoji: '🚗' },
  garden:       { label: 'Gardens', color: '#22c55e', emoji: '🌿' },
  dining:       { label: 'Dining', color: '#f43f5e', emoji: '🍽️' },
  cafe:         { label: 'Cafés', color: '#a16207', emoji: '☕' },
  bakery:       { label: 'Bakeries', color: '#d97706', emoji: '🥐' },
  'local-food': { label: 'Local Food', color: '#ea580c', emoji: '🥘' },
  michelin:     { label: 'Michelin', color: '#facc15', emoji: '⭐' },
  pho:          { label: 'Pho', color: '#7c3aed', emoji: '🍜' },
  stay:         { label: 'Stays', color: '#eab308', emoji: '🏨' },
  experience:   { label: 'Experiences', color: '#ec4899', emoji: '🌸' },
  other:        { label: 'Other', color: '#6b7280', emoji: '📍' }
}
