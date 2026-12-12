---
name: Carte Postale
idea: A postcard pinned to a map. The map of the Riviera is the picture; the plan sits on it as frosted paper, written in a hotel-stationery serif with one bougainvillea-pink accent.
variation: Richard's method, mobile-app variation (map-first). Bottom tab bar and bottom sheet on a phone, the same panel as a left column on desktop. The map is the "real background" of step 5, so no stock photograph is laid behind the UI.
fonts:
  display: Gilda Display 400 (roman only). SIL OFL 1.1. Self-hosted via @fontsource/gilda-display.
  text: Nunito Sans variable, 200-1000 (used at 400, 600, 700). SIL OFL 1.1. Self-hosted via @fontsource-variable/nunito-sans.
  note: Gilda Display has one weight and no italic, so it is never bolded or slanted; font-synthesis is off. Chosen because Gilda reads like engraved hotel stationery (the trip is an anniversary on the Riviera) and Nunito Sans has the rounded, legible numerals a list of times and distances needs. Not used by any of the other apps.
colours:
  paper: "#f8f5ef  page and panel tint"
  paper-deep: "#efe9de  photo placeholders, hover fills"
  card: "#fffdf9  the one card surface, inputs, default buttons"
  ink: "#1c2733  text (13.9:1 on paper; at least 11.7:1 on glass over the darkest map colour)"
  ink-soft: "#3e4954  secondary text (8.4:1 on paper; at least 7.1:1 on glass)"
  line: "#e3dccf  hairlines and card borders"
  accent: "#b3204f  bougainvillea: primary button, active markers, route line, pins (white on it 6.5:1)"
  accent-deep: "#8f1940  accent as text: links, active tab, hover fill (8.1:1 on paper; at least 6.8:1 on glass, large or bold only below 7)"
  accent-tint: "#f8e6ec  selected row, pills (accent-deep on it 7.4:1)"
  day colours: "six route colours in src/lib/dayColors.ts, used only for the day dot, numbered stops and the route line of that day"
  category colours: "pin borders only (src/types.ts)"
type:
  display: Gilda Display 400, 1.75rem / 1.12, tracking -0.01em (app title on desktop, place name)
  h1: Gilda Display 400, 1.375rem / 1.2 (panel headings, app title on a phone)
  h2: Nunito Sans 700, 1rem / 1.3 (day titles, figures)
  h3: Nunito Sans 700, 0.875rem / 1.3 (place names in lists, buttons)
  body: Nunito Sans 400, 0.9375rem / 1.55
  caption: Nunito Sans 400, 0.8125rem / 1.4 (600 on chips and tabs)
  label: Nunito Sans 700, 0.6875rem / 1.3, uppercase, tracking 0.08em
shape:
  card: "#fffdf9, 1px line border, 14px radius, no shadow. Active state changes only the border colour to accent."
  glass: "paper at 92%, blur 18px, saturate 1.3, 1px white inner highlight, two-layer shadow. Used for the header, list panel, tab bar, place panel, map buttons and dialogs."
  radius: 20px panels, 14px card, 10px thumbnails, 999px buttons and chips
motion:
  ease: cubic-bezier(0.22, 1, 0.36, 1)
  ui: 180 ms for hovers and the CTA swap; 300 ms for the drawer and sheet
  reduced: all animation and transitions off under prefers-reduced-motion
---

# Carte Postale

The look of "Notre Côte d'Azur — May 2026", an anniversary trip planner: a six-day plan, 153 places, favourites and a route builder on one map.

## What makes it this app

1. The map is never a box on the page. It fills the screen and everything else floats on it as frosted paper, so the six coloured day routes are the first thing seen.
2. The header says what the app is in one line with numbers taken from the data ("6-day plan · 153 places"), and the three tabs carry their counts.
3. Gilda Display for the two heading sizes only; everything you act on is Nunito Sans.
4. One pink. The primary button says the action at rest and the outcome on hover ("Open the day in Google Maps" becomes "Drive 5 stops · 23 min"), using the stop count and the drive time the app has just computed.

## Rules

- Seven text styles (`.t-display` to `.t-label` in `src/index.css`). No ad-hoc sizes.
- One card (`.card`). Lists inside a card are divided by hairlines, not by more boxes. Emphasis comes from type and spacing.
- Actions before information: in a day, the Google Maps button and Edit come before the stops; in a place, directions and "add to" come before the description.
- Glass only over the map. If text on glass falls below 7:1 (below 4.5:1 for large or bold accent text), raise the glass opacity.
- Icons are Lucide, 1.75 stroke, 16 to 20 px. Category emoji are data and stay on pins, chips and placeholders only.
- Numbers in the UI (days, places, stops, minutes, kilometres) are computed from `src/data` or from the routing response, never typed in.
- A place shows a photograph only if it is a real photograph of that place. Otherwise it shows the placeholder (paper-deep tile with the category emoji).
- Private details (a stay's street address, listing or host name) are removed from `src/data/pois.json`, not blurred: the place keeps its town, its pin is rounded to two decimal places, and each removed value is listed in `masked` and drawn as a dashed chip with a soft striped bar (`.hidden-chip`, read out as "hidden for privacy").
- Phone: tap targets are at least 40 px (44 px for icon buttons); the page never scrolls sideways.

## Never

- Gradients, glows, pulsing pins, a second card style, a "welcome" banner.
- Random or stand-in photographs, hotlinked images, a live keyword image search.
- Invented copy about the trip, prices or reviews.
- Google Fonts or CDN stylesheets: fonts and Leaflet CSS are bundled.

## Navigation

Three sections: Plan, Explore, Saved (Saved groups Favourites and My route). ⌘K or Ctrl+K opens search from anywhere: Recent, Pages, Actions, Days and Places, with arrow keys, Enter and Esc.

## Credits and licences

- Typefaces: Gilda Display (Eduardo Tunni, SIL OFL 1.1); Nunito Sans (Vernon Adams, Jacques Le Bailly, Manvel Shmavonyan, Alexei Vanyashin, SIL OFL 1.1).
- Icons: Lucide (ISC).
- Map: Leaflet (BSD-2-Clause); tiles and data © OpenStreetMap contributors (ODbL), credited on the map.
- Photographs: 84 files from Wikimedia Commons, stored in `public/photos/` and re-encoded at 960 px and 240 px (a change that the CC licences require to be noted). Each file's author, licence, licence link and source page are in `src/data/pois.json` under `credit` and are shown under the photo in the app. Licences in use: CC BY 2.0, 2.5, 3.0, 4.0; CC BY-SA 2.0, 2.0 UK, 3.0, 4.0; CC0; public domain. `scripts/photo-overrides.json` lists the file chosen for every place, and `null` for the 69 places where no real photo was found.
