// Writes public/atlas-land.svg, the map behind the Atlas preview on the home page: node scripts/atlas-land.mjs
// It is a file of its own because the coastline alone made every home page 400 KB heavier.
// Size, margin and projection must match components/home/AtlasPreview.tsx.
import { readFileSync, writeFileSync } from 'fs'
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'

const world = JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json', 'utf8'))
const fc = feature(world, world.objects.countries)
const land = { ...fc, features: fc.features.filter((f) => f.id !== '010') }
const path = geoPath(geoEqualEarth().fitExtent([[8, 8], [712, 372]], land))
const short = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(+(+n).toFixed(1)))
writeFileSync('public/atlas-land.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 380"><path d="${short(path(geoGraticule10()))}" fill="none" stroke="#1c2a44" stroke-width=".6"/><path d="${short(path(land))}" fill="#1f2a3d" stroke="#334155" stroke-width=".6"/></svg>`)
