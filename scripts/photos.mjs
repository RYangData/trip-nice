#!/usr/bin/env node
// Finds a real, freely licensed photograph on Wikimedia Commons for every place in
// src/data/pois.json, stores it in public/photos/ and records author + licence.
//
//   node scripts/photos.mjs find            search Commons, write scripts/photo-candidates.json
//   node scripts/photos.mjs search "query"  list Commons files for a query (to fill overrides by hand)
//   node scripts/photos.mjs apply           download the chosen files, write credits into pois.json
//
// scripts/photo-overrides.json is the hand-checked layer: { "<poi id>": "File:Name.jpg" } forces a
// file, { "<poi id>": null } means "no real photo of this place exists; show the placeholder".
// A place only gets a photo automatically when the file's title, description or categories name it.
// Nothing is ever taken from a random-photo service.

import fs from 'node:fs/promises'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const POIS = path.join(ROOT, 'src/data/pois.json')
const CANDIDATES = path.join(ROOT, 'scripts/photo-candidates.json')
const OVERRIDES = path.join(ROOT, 'scripts/photo-overrides.json')
const OUT = path.join(ROOT, 'public/photos')
const MARKERS = path.join(ROOT, 'scripts/.photo-work')
const API = 'https://commons.wikimedia.org/w/api.php'
const UA = 'NotreCoteDAzurTripPlanner/1.0 (https://nice-anni-boo.vercel.app; one-off photo credit script)'
const WIDTH = 960

const sleep = ms => new Promise(r => setTimeout(r, ms))
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const strip = html => (html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim()

const STOP = new Set(('le la les l de du des d the and et a au aux by of sur en chez restaurant cafe coffee boulangerie patisserie ' +
  'maison bakery musee museum old town village viewpoint walk coastal st saint sainte').split(' '))
const SKIP_RE = /coat[ _-]of[ _-]arms|blason|flag[ _-]of|locator|\bcarte\b|\bmap\b|\bplan\b|logo|icon|diagram|\.svg$|\.pdf$|\.tiff?$|\.gif$|\.webm$|\.ogv$/i
// Free licences that allow reuse with credit. GFDL-only files are skipped (they require the full licence text).
const LICENCE_OK = /^(cc-by(-sa)?-\d|cc-by(-sa)?$|cc0|cc-zero|pd|cc-pd)/i

async function api(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } })
    if (r.ok) return r.json()
    await sleep(1500 * (attempt + 1))
  }
  throw new Error('Commons API failed: ' + url)
}

const II = { prop: 'imageinfo|coordinates', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(WIDTH) }

const cleanAuthor = a => a.replace(/^No machine-readable author provided\.\s*(.+?)\s+assumed.*$/, '$1').replace(/~commonswiki$/, '')

function toCandidate(page) {
  const ii = page?.imageinfo?.[0]
  if (!ii) return null
  const m = ii.extmetadata || {}
  return {
    title: page.title,
    thumb: ii.thumburl || ii.url,
    width: ii.width, height: ii.height, mime: ii.mime,
    author: cleanAuthor(strip(m.Artist?.value) || strip(m.Credit?.value) || 'Unknown author'),
    licence: strip(m.LicenseShortName?.value),
    licenceCode: (m.License?.value || '').toLowerCase(),
    licenceUrl: m.LicenseUrl?.value || '',
    description: strip(m.ImageDescription?.value).slice(0, 300),
    categories: m.Categories?.value || '',
    coord: page.coordinates?.[0] ? { lat: page.coordinates[0].lat, lng: page.coordinates[0].lon } : null,
    page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_')),
  }
}

function usable(c) {
  if (!c) return false
  if (!/^image\/(jpeg|png)$/.test(c.mime) || SKIP_RE.test(c.title)) return false
  if (c.width < 800 || c.height > c.width * 1.6) return false
  const publicDomain = /public domain|^pd|cc0/i.test(c.licence) || /^(pd|cc0|cc-zero)/.test(c.licenceCode)
  return publicDomain || LICENCE_OK.test(c.licenceCode)
}

async function byTitle(title) {
  const j = await api({ action: 'query', titles: title, ...II })
  return toCandidate(j?.query?.pages?.[0])
}
async function bySearch(q, limit = 12) {
  const j = await api({ action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: String(limit), gsrsearch: q + ' filetype:bitmap', ...II })
  return (j?.query?.pages || []).sort((a, b) => a.index - b.index).map(toCandidate).filter(Boolean)
}
async function byCoords(lat, lng, radius = 200) {
  const j = await api({ action: 'query', generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: String(radius), ggsnamespace: '6', ggslimit: '40', ...II })
  return (j?.query?.pages || []).map(toCandidate).filter(Boolean)
}

function metres(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

function nameParts(poi) {
  const town = (poi.name.match(/\(([^)]+)\)/)?.[1] || '').replace(/Old Town|Restaurant,|Ice Cream|Instagram Spot|Lemon Stairway/gi, '').trim()
  const core = poi.name.replace(/\s*\([^)]*\)\s*/g, ' ').split(/ — | - /)[0].trim()
  const tokens = fold(core).split(/[^a-z0-9]+/).filter(t => t.length > 1 && !STOP.has(t))
  return { core, town, tokens, townTokens: fold(town).split(/[^a-z0-9]+/).filter(t => t.length > 2 && !STOP.has(t)) }
}

// A candidate "names the place" when every distinctive word of the place name appears in its
// title, description or categories, and it is either tagged with the town or geotagged nearby.
function score(poi, c) {
  const { tokens, townTokens } = nameParts(poi)
  const hay = fold(`${c.title} ${c.description} ${c.categories}`)
  const hits = tokens.filter(t => hay.includes(t)).length
  const named = tokens.length > 0 && hits === tokens.length
  const dist = c.coord ? metres(poi, c.coord) : null
  const placed = (dist != null && dist < 500) || townTokens.some(t => hay.includes(t)) || townTokens.length === 0
  let s = tokens.length ? hits / tokens.length : 0
  if (dist != null && dist < 500) s += 0.3
  if (c.width >= c.height) s += 0.1
  if (fold(c.title).includes(tokens.join(' '))) s += 0.2
  return { s, auto: named && placed, dist }
}

async function find() {
  const pois = JSON.parse(await fs.readFile(POIS, 'utf8'))
  const out = {}
  for (const poi of pois) {
    const { core, town } = nameParts(poi)
    const seen = new Map()
    const add = (list, via) => { for (const c of list) if (usable(c) && !seen.has(c.title)) seen.set(c.title, { ...c, via }) }
    try {
      // 1. The file the app already pointed at, when it was a Wikimedia one.
      const m = (poi.image || '').match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/)
      if (m) add([await byTitle('File:' + decodeURIComponent(m[1]))], 'existing')
      // 2. Search by name (+ town), 3. files geotagged within 200 m.
      add(await bySearch(`"${core}" ${town}`.trim()), 'name')
      if (seen.size < 4) add(await bySearch(`${core} ${town}`.trim()), 'name-loose')
      add(await byCoords(poi.lat, poi.lng), 'coords')
    } catch (e) { console.error(poi.id, e.message) }
    const ranked = [...seen.values()].map(c => ({ ...c, ...score(poi, c) }))
      .sort((a, b) => (b.auto - a.auto) || (b.s - a.s)).slice(0, 6)
    out[poi.id] = { name: poi.name, category: poi.category, pick: ranked[0]?.auto ? ranked[0].title : null, candidates: ranked }
    console.log(ranked[0]?.auto ? 'ok  ' : '--  ', poi.id, '→', ranked[0]?.auto ? ranked[0].title : `(no confident match; ${ranked.length} candidates)`)
    await sleep(150)
  }
  await fs.writeFile(CANDIDATES, JSON.stringify(out, null, 1))
}

async function download(url, file) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } })
    if (r.ok) { await fs.writeFile(file, Buffer.from(await r.arrayBuffer())); return }
    await sleep(2000 * (attempt + 1))
  }
  throw new Error('download failed: ' + url)
}

async function apply() {
  const pois = JSON.parse(await fs.readFile(POIS, 'utf8'))
  const cands = JSON.parse(await fs.readFile(CANDIDATES, 'utf8'))
  const overrides = JSON.parse(await fs.readFile(OVERRIDES, 'utf8').catch(() => '{}'))
  await fs.rm(OUT, { recursive: true, force: true }); await fs.rm(MARKERS, { recursive: true, force: true })
  await fs.mkdir(path.join(OUT, 'thumbs'), { recursive: true }); await fs.mkdir(MARKERS, { recursive: true })
  let withPhoto = 0
  for (const poi of pois) {
    const title = poi.id in overrides ? overrides[poi.id] : cands[poi.id]?.pick
    delete poi.credit; delete poi.thumb
    if (!title) { poi.image = ''; continue }
    let c = cands[poi.id]?.candidates.find(x => x.title === title)
    if (!c) { c = await byTitle(title); await sleep(150) }
    if (!usable(c)) { console.error('NOT USABLE (licence/format):', poi.id, title, c?.licence); poi.image = ''; continue }
    const file = path.join(OUT, `${poi.id}.jpg`)
    const thumb = path.join(OUT, 'thumbs', `${poi.id}.jpg`)
    const marker = path.join(MARKERS, `${poi.id}.txt`)
    if (await fs.readFile(marker, 'utf8').catch(() => '') !== title) {
      const raw = path.join(MARKERS, `${poi.id}.download`)
      await download(c.thumb, raw)
      // Re-encode with macOS sips: 960 px JPEG for the detail view, 240 px for lists.
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-Z', String(WIDTH), raw, '--out', file], { stdio: 'ignore' })
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '-Z', '240', raw, '--out', thumb], { stdio: 'ignore' })
      await fs.rm(raw); await fs.writeFile(marker, title); await sleep(250)
    }
    poi.image = `photos/${poi.id}.jpg`
    poi.thumb = `photos/thumbs/${poi.id}.jpg`
    poi.credit = { author: cleanAuthor(c.author).slice(0, 80), licence: c.licence, licenceUrl: c.licenceUrl, source: c.page, file: c.title }
    withPhoto++
  }
  await fs.writeFile(POIS, JSON.stringify(pois, null, 1) + '\n')
  console.log(`${withPhoto} of ${pois.length} places have a photo; ${pois.length - withPhoto} show the placeholder.`)
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'find') await find()
else if (cmd === 'apply') await apply()
else if (cmd === 'search') for (const c of await bySearch(arg, 20)) console.log(usable(c) ? 'ok ' : 'no ', c.title, '|', c.licence, '|', c.author.slice(0, 40), '|', `${c.width}x${c.height}`)
else console.log('usage: node scripts/photos.mjs find | search "query" | apply')
