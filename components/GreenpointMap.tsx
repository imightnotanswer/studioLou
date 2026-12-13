'use client'

import map from '@/lib/greenpointMap.json'

// A drawn map of Greenpoint in the site's colours, made once from OpenStreetMap data by
// scripts/generate-greenpoint-map.py. Static SVG: no tiles, no map library.
// Contact uses it for the studio and directions; About adds the neighbourhood spots.

export interface MapSpot {
  name: string
  address: string
  lat: number
  lng: number
  url?: string
}

interface GreenpointMapProps {
  /** Neighbourhood spots to mark (About page). */
  spots?: MapSpot[]
  /** The spot to highlight, by name. */
  activeSpot?: string | null
  onSpotHover?: (name: string | null) => void
  onSpotSelect?: (name: string | null) => void
  /** Show the studio's name card (Contact) or just a small labelled marker (About). */
  studio?: 'card' | 'marker'
  showDirections?: boolean
  className?: string
}

const DIRECTIONS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=Greenpoint+Facialist,+960+Manhattan+Ave,+Brooklyn,+NY+11222'

const WATER = '#c3d3d9'
const LAND = '#f4ecd3'
const BROWN = '#440a09'
const OLIVE = '#a1aa2e'

const SHORT: Record<string, string> = {
  'Manhattan Avenue': 'Manhattan Ave',
  'Greenpoint Avenue': 'Greenpoint Ave',
  'Nassau Avenue': 'Nassau Ave',
  'Franklin Street': 'Franklin St',
  'McGuinness Boulevard': 'McGuinness Blvd',
}

const { lat0, lon0, kx, ky } = map.projection
const project = (lat: number, lng: number): [number, number] => [
  (lng - lon0) * kx + map.W / 2,
  (lat0 - lat) * ky + map.H / 2,
]

const mapsLink = (s: MapSpot) =>
  s.url ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.address}`)}`

/** Rough label width for Figtree at a given size (SVG text can't size its own background). */
const textWidth = (text: string, size: number) => text.length * size * 0.56

export function GreenpointMap({
  spots = [],
  activeSpot = null,
  onSpotHover,
  onSpotSelect,
  studio = 'card',
  showDirections = false,
  className = '',
}: GreenpointMapProps) {
  const [sx, sy] = map.studio
  const labels = map.streetLabels as Record<string, number[]>
  const stations = map.stations as [string, number, number][]
  const parkLabels = (map.parkLabels as [string, number, number][]).filter(
    ([name], i, all) => all.findIndex(([n]) => n === name) === i,
  )
  const active = spots.find((s) => s.name === activeSpot)

  return (
    <figure className={`relative h-full w-full overflow-hidden rounded-[2rem] border border-brownDeep/25 bg-cream ${className}`}>
      <svg
        viewBox={`0 0 ${map.W} ${map.H}`}
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full select-none font-body"
        role="img"
        aria-label={
          spots.length
            ? `Map of Greenpoint, Brooklyn, marking ${spots.map((s) => s.name).join(', ')} and the studio`
            : 'Map of Greenpoint, Brooklyn, showing Greenpoint Facialist at 960 Manhattan Avenue, by the Greenpoint Avenue G stop'
        }
        onClick={() => onSpotSelect?.(null)}
      >
        <rect width={map.W} height={map.H} fill={WATER} />
        <path d={map.land} fill={LAND} />
        <path d={map.parks} fill={OLIVE} fillOpacity={0.22} />

        <g fill="none" stroke={BROWN} strokeLinecap="round" strokeLinejoin="round">
          <path d={map.minor} strokeWidth={1.4} strokeOpacity={0.14} />
          <path d={map.mid} strokeWidth={2.4} strokeOpacity={0.24} />
          <path d={map.major} strokeWidth={3.4} strokeOpacity={0.3} />
        </g>

        {/* water and park names */}
        <g fill={BROWN} fillOpacity={0.45} fontStyle="italic" fontSize={15} letterSpacing={1}>
          <text x={46} y={430} transform="rotate(-78 46 430)">East River</text>
          <text x={330} y={40} transform="rotate(14 330 40)">Newtown Creek</text>
        </g>
        <g fill={OLIVE} fontSize={11} letterSpacing={2.2} fontWeight={600} textAnchor="middle">
          {parkLabels.map(([name, x, y]) => (
            <text key={name} x={x} y={y}>
              {name.replace('Monsignor ', '').toUpperCase()}
            </text>
          ))}
        </g>

        {/* street names */}
        <g fill={BROWN} fillOpacity={0.55} fontSize={10.5} letterSpacing={1.6} textAnchor="middle">
          {Object.entries(labels).map(([name, [x, y, a]]) => (
            <text key={name} x={x} y={y} dy={-5} transform={`rotate(${a} ${x} ${y})`}>
              {(SHORT[name] ?? name).toUpperCase()}
            </text>
          ))}
        </g>

        {/* G train stops */}
        {stations.map(([name, x, y]) => (
          <g key={name}>
            <circle cx={x} cy={y} r={8} fill={OLIVE} />
            <text x={x} y={y + 3.8} textAnchor="middle" fontSize={11} fontWeight={700} fill={LAND}>
              G
            </text>
            <text x={x - 13} y={y + 4} textAnchor="end" fontSize={10.5} letterSpacing={0.6} fill={BROWN} fillOpacity={0.75}>
              {name.replace('Avenue', 'Av')}
            </text>
          </g>
        ))}

        {/* neighbourhood spots */}
        {spots.map((s) => {
          const [x, y] = project(s.lat, s.lng)
          const on = s.name === activeSpot
          return (
            <g
              key={s.name}
              className="cursor-pointer"
              onMouseEnter={() => onSpotHover?.(s.name)}
              onMouseLeave={() => onSpotHover?.(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSpotSelect?.(on ? null : s.name)
              }}
            >
              <circle cx={x} cy={y} r={16} fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={on ? 9 : 6.5}
                fill={on ? BROWN : OLIVE}
                stroke={LAND}
                strokeWidth={2.5}
                style={{ transition: 'r 0.2s ease, fill 0.2s ease' }}
              />
            </g>
          )
        })}

        {/* the studio */}
        <g>
          <circle cx={sx} cy={sy} r={studio === 'card' ? 9 : 7} fill={BROWN} stroke={LAND} strokeWidth={3} />
          {studio === 'card' ? (
            <g transform={`translate(${sx + 18} ${sy - 58})`}>
              <rect width={196} height={50} rx={25} fill={BROWN} />
              <text x={98} y={22} textAnchor="middle" fontSize={14} fontWeight={600} fill={LAND} letterSpacing={0.4}>
                Greenpoint Facialist
              </text>
              <text x={98} y={38} textAnchor="middle" fontSize={10.5} fill={LAND} fillOpacity={0.8} letterSpacing={0.8}>
                960 MANHATTAN AVE · 4TH FL
              </text>
            </g>
          ) : (
            <text x={sx + 13} y={sy - 8} fontSize={11} fontWeight={600} letterSpacing={1.4} fill={BROWN}>
              THE STUDIO
            </text>
          )}
        </g>

        {/* the highlighted spot's name card, drawn last so it sits on top */}
        {active &&
          (() => {
            const [x, y] = project(active.lat, active.lng)
            const w = Math.max(textWidth(active.name, 15), textWidth('OPEN IN MAPS ↗', 10.5) + 20) + 36
            const h = 50
            // keep the card inside the square crop the About page shows (y 100–700)
            const left = Math.min(Math.max(x - w / 2, 70), map.W - 70 - w)
            const top = y - h - 18 < 110 ? y + 18 : y - h - 18
            return (
              <a href={mapsLink(active)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                <g transform={`translate(${left} ${top})`}>
                  <rect width={w} height={h} rx={h / 2} fill={BROWN} />
                  <text x={w / 2} y={22} textAnchor="middle" fontSize={15} fontWeight={600} fill={LAND}>
                    {active.name}
                  </text>
                  <text x={w / 2} y={38} textAnchor="middle" fontSize={10.5} letterSpacing={1} fill={LAND} fillOpacity={0.75}>
                    OPEN IN MAPS ↗
                  </text>
                </g>
              </a>
            )
          })()}
      </svg>

      {showDirections && (
        <a
          href={DIRECTIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-4 left-4 rounded-full bg-cream/95 px-4 py-2 font-accent text-sm text-brownDeep shadow-sm ring-1 ring-brownDeep/15 transition-colors hover:bg-olive hover:text-cream"
        >
          Get directions ↗
        </a>
      )}
      <figcaption className="pointer-events-none absolute bottom-2 right-4 font-body text-[10px] text-brownDeep/50">
        © OpenStreetMap
      </figcaption>
    </figure>
  )
}
