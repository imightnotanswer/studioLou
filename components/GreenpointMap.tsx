'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import map from '@/lib/greenpointMap.json'

// A drawn map of Greenpoint in the site's colours, made once from OpenStreetMap data by
// scripts/generate-greenpoint-map.py. Static SVG (no tiles, no map library) that can be zoomed
// and dragged: pinch, ctrl/trackpad-pinch scroll, double-click, or the +/− buttons. Plain page
// scrolling is left alone. Streets scale with the zoom; markers and labels stay the same size and
// more street names appear as you zoom in.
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

const { W, H } = map
const MIN_ZOOM = 1
const MAX_ZOOM = 6

const SHORT: Record<string, string> = {
  'Manhattan Avenue': 'Manhattan Ave',
  'Greenpoint Avenue': 'Greenpoint Ave',
  'Nassau Avenue': 'Nassau Ave',
  'Franklin Street': 'Franklin St',
  'McGuinness Boulevard': 'McGuinness Blvd',
}

const { lat0, lon0, kx, ky } = map.projection
const project = (lat: number, lng: number): [number, number] => [(lng - lon0) * kx + W / 2, (lat0 - lat) * ky + H / 2]

const mapsLink = (s: MapSpot) =>
  s.url ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.address}`)}`

/** Rough label width for Figtree at a given size (SVG text can't size its own background). */
const textWidth = (text: string, size: number) => text.length * size * 0.56

type View = { s: number; tx: number; ty: number }
type Box = { x: number; y: number; w: number; h: number; k: number } // visible part of the viewBox, and px per unit

const streetNames = map.streetNames as [string, number, number, number, number][]
const curatedLabels = Object.entries(map.streetLabels as Record<string, number[]>)
const stations = map.stations as [string, number, number][]
const parkLabels = (map.parkLabels as [string, number, number][]).filter(
  ([name], i, all) => all.findIndex(([n]) => n === name) === i,
)

export function GreenpointMap({
  spots = [],
  activeSpot = null,
  onSpotHover,
  onSpotSelect,
  studio = 'card',
  showDirections = false,
  className = '',
}: GreenpointMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [view, setView] = useState<View>({ s: 1, tx: 0, ty: 0 })
  const [animate, setAnimate] = useState(false)
  // About page: the studio marker shows its address card on hover, or stays open after a click/tap
  const [studioHover, setStudioHover] = useState(false)
  const [studioPinned, setStudioPinned] = useState(false)
  const [box, setBox] = useState<Box>({ x: 0, y: 0, w: W, h: H, k: 1 })
  const boxRef = useRef(box)
  const viewRef = useRef(view)
  viewRef.current = view
  boxRef.current = box

  // what part of the 600x800 drawing the container actually shows (preserveAspectRatio slice)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const measure = () => {
      const r = svg.getBoundingClientRect()
      if (!r.width || !r.height) return
      const k = Math.max(r.width / W, r.height / H)
      const w = r.width / k
      const h = r.height / k
      setBox({ x: (W - w) / 2, y: (H - h) / 2, w, h, k })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(svg)
    return () => ro.disconnect()
  }, [])

  const clamp = useCallback((v: View): View => {
    const b = boxRef.current
    const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.s))
    const tx = Math.min(b.x, Math.max(b.x + b.w - W * s, v.tx))
    const ty = Math.min(b.y, Math.max(b.y + b.h - H * s, v.ty))
    return { s, tx, ty }
  }, [])

  /** Zoom to scale s keeping the drawing point under (ux, uy) still. */
  const zoomAt = useCallback(
    (s: number, ux: number, uy: number, smooth = false) => {
      const v = viewRef.current
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, s))
      setAnimate(smooth)
      setView(clamp({ s: next, tx: ux - ((ux - v.tx) * next) / v.s, ty: uy - ((uy - v.ty) * next) / v.s }))
    },
    [clamp],
  )

  const toUnits = (clientX: number, clientY: number): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect()
    const b = boxRef.current
    return [b.x + (clientX - r.left) / b.k, b.y + (clientY - r.top) / b.k]
  }

  // trackpad pinch and ctrl/cmd + scroll zoom; plain scrolling still scrolls the page
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const [ux, uy] = toUnits(e.clientX, e.clientY)
      zoomAt(viewRef.current.s * Math.exp(-e.deltaY * 0.01), ux, uy)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  // drag to pan, two fingers to pinch
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; s: number; moved: boolean } | null>(null)
  const dragged = useRef(false)

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('a')) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragged.current = false
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values())
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), s: viewRef.current.s, moved: true }
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const cur = { x: e.clientX, y: e.clientY }
    pointers.current.set(e.pointerId, cur)
    const b = boxRef.current
    if (pointers.current.size >= 2 && gesture.current) {
      const [p, q] = Array.from(pointers.current.values())
      const dist = Math.hypot(p.x - q.x, p.y - q.y)
      const [ux, uy] = toUnits((p.x + q.x) / 2, (p.y + q.y) / 2)
      dragged.current = true
      zoomAt(gesture.current.s * (dist / gesture.current.dist), ux, uy)
      return
    }
    const dx = (cur.x - prev.x) / b.k
    const dy = (cur.y - prev.y) / b.k
    if (!dragged.current && Math.hypot(cur.x - prev.x, cur.y - prev.y) < 2) return
    dragged.current = true
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    setAnimate(false)
    const v = viewRef.current
    setView(clamp({ s: v.s, tx: v.tx + dx, ty: v.ty + dy }))
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) gesture.current = null
  }

  // buttons zoom toward the studio while it's on screen, otherwise toward the middle
  const zoomButton = (factor: number) => {
    const b = boxRef.current
    const v = viewRef.current
    const X = map.studio[0] * v.s + v.tx
    const Y = map.studio[1] * v.s + v.ty
    const onScreen = X > b.x && X < b.x + b.w && Y > b.y && Y < b.y + b.h
    zoomAt(v.s * factor, onScreen ? X : b.x + b.w / 2, onScreen ? Y : b.y + b.h / 2, true)
  }

  const { s, tx, ty } = view
  const px = (x: number) => x * s + tx
  const py = (y: number) => y * s + ty
  const inView = (x: number, y: number, pad = 40) =>
    x > box.x - pad && x < box.x + box.w + pad && y > box.y - pad && y < box.y + box.h + pad
  // streets thicken gently as you zoom in (not in proportion, or they turn into slabs)
  const sw = (w: number) => (w * Math.pow(s, 0.55)) / s
  const zoomed = s > 1.01
  const active = spots.find((sp) => sp.name === activeSpot)

  const streetLabelsShown =
    s < 1.6
      ? curatedLabels.map(([name, [x, y, a]]) => [(SHORT[name] ?? name).toUpperCase(), x, y, a] as const)
      : streetNames.filter((r) => r[4] === 1 || s >= 2.4).map(([n, x, y, a]) => [n, x, y, a] as const)

  return (
    <figure className={`relative h-full w-full overflow-hidden rounded-[2rem] border border-brownDeep/25 bg-cream ${className}`}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className={`h-full w-full select-none font-body ${zoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={{ touchAction: zoomed ? 'none' : 'pan-y' }}
        role="img"
        aria-label={
          spots.length
            ? `Map of Greenpoint, Brooklyn, marking ${spots.map((sp) => sp.name).join(', ')} and the studio`
            : 'Map of Greenpoint, Brooklyn, showing Greenpoint Facialist at 960 Manhattan Avenue, by the Greenpoint Avenue G stop'
        }
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const [ux, uy] = toUnits(e.clientX, e.clientY)
          zoomAt(s * 2, ux, uy, true)
        }}
        onClick={() => {
          if (dragged.current) return
          onSpotSelect?.(null)
          setStudioPinned(false)
        }}
      >
        <rect width={W} height={H} fill={WATER} />

        {/* the drawing: scales and moves with the zoom */}
        <g
          style={{
            transform: `translate(${tx}px, ${ty}px) scale(${s})`,
            transformOrigin: '0 0',
            transition: animate ? 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
          }}
          onTransitionEnd={() => setAnimate(false)}
        >
          <path d={map.land} fill={LAND} />
          <path d={map.parks} fill={OLIVE} fillOpacity={0.22} />
          <g fill="none" stroke={BROWN} strokeLinecap="round" strokeLinejoin="round">
            <path d={map.minor} strokeWidth={sw(1.4)} strokeOpacity={0.16} />
            <path d={map.mid} strokeWidth={sw(2.4)} strokeOpacity={0.26} />
            <path d={map.major} strokeWidth={sw(3.4)} strokeOpacity={0.32} />
          </g>
        </g>

        {/* labels and markers: placed on the drawing, but always the same size */}
        {!animate && (
          <>
            <g fill={BROWN} fillOpacity={0.45} fontStyle="italic" fontSize={15} letterSpacing={1}>
              <text x={px(46)} y={py(430)} transform={`rotate(-78 ${px(46)} ${py(430)})`}>
                East River
              </text>
              <text x={px(330)} y={py(40)} transform={`rotate(14 ${px(330)} ${py(40)})`}>
                Newtown Creek
              </text>
            </g>
            <g fill={OLIVE} fontSize={11} letterSpacing={2.2} fontWeight={600} textAnchor="middle">
              {parkLabels.map(([name, x, y]) => (
                <text key={name} x={px(x)} y={py(y)}>
                  {name.replace('Monsignor ', '').toUpperCase()}
                </text>
              ))}
            </g>
            <g
              fill={BROWN}
              fillOpacity={0.55}
              fontSize={10.5}
              letterSpacing={1.6}
              textAnchor="middle"
              stroke={LAND}
              strokeWidth={3}
              strokeOpacity={0.85}
              paintOrder="stroke"
            >
              {streetLabelsShown.map(([name, x, y, a], i) => {
                const X = px(x)
                const Y = py(y)
                if (!inView(X, Y)) return null
                return (
                  <text key={`${name}-${i}`} x={X} y={Y} dy={3.5} transform={`rotate(${a} ${X} ${Y})`}>
                    {name}
                  </text>
                )
              })}
            </g>

            {stations.map(([name, x, y]) => (
              <g key={name}>
                <circle cx={px(x)} cy={py(y)} r={8} fill={OLIVE} />
                <text x={px(x)} y={py(y) + 3.8} textAnchor="middle" fontSize={11} fontWeight={700} fill={LAND}>
                  G
                </text>
                <text
                  x={px(x) - 13}
                  y={py(y) + 4}
                  textAnchor="end"
                  fontSize={10.5}
                  letterSpacing={0.6}
                  fill={BROWN}
                  fillOpacity={0.75}
                  stroke={LAND}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {name.replace('Avenue', 'Av')}
                </text>
              </g>
            ))}

            {spots.map((sp) => {
              const [x, y] = project(sp.lat, sp.lng)
              const on = sp.name === activeSpot
              return (
                <g
                  key={sp.name}
                  className="cursor-pointer"
                  onMouseEnter={() => onSpotHover?.(sp.name)}
                  onMouseLeave={() => onSpotHover?.(null)}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!dragged.current) onSpotSelect?.(sp.name)
                  }}
                >
                  <circle cx={px(x)} cy={py(y)} r={24} fill="transparent" />
                  <circle
                    cx={px(x)}
                    cy={py(y)}
                    r={on ? 17 : 13}
                    fill={on ? BROWN : OLIVE}
                    stroke={LAND}
                    strokeWidth={3}
                  />
                </g>
              )
            })}

            {(() => {
              const [x, y] = map.studio
              const X = px(x)
              const Y = py(y)
              const showCard = studio === 'card' || studioHover || studioPinned
              // card above and to the right of the marker, kept inside the visible map
              const cardW = 196
              const cardX = Math.min(Math.max(X + 22, box.x + 12), box.x + box.w - 12 - cardW)
              const cardY = Y - 64 < box.y + 12 ? Y + 18 : Y - 64
              const card = (
                <g transform={`translate(${cardX} ${cardY})`}>
                  <rect width={cardW} height={50} rx={25} fill={BROWN} />
                  <text x={98} y={22} textAnchor="middle" fontSize={14} fontWeight={600} fill={LAND} letterSpacing={0.4}>
                    Greenpoint Facialist
                  </text>
                  <text x={98} y={38} textAnchor="middle" fontSize={10.5} fill={LAND} fillOpacity={0.8} letterSpacing={0.8}>
                    960 MANHATTAN AVE · 4TH FL
                  </text>
                </g>
              )
              if (studio === 'card') {
                return (
                  <g>
                    <circle cx={X} cy={Y} r={15} fill={BROWN} stroke={LAND} strokeWidth={3.5} />
                    {card}
                  </g>
                )
              }
              return (
                <g
                  className="cursor-pointer"
                  onMouseEnter={() => setStudioHover(true)}
                  onMouseLeave={() => setStudioHover(false)}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!dragged.current) setStudioPinned(true)
                  }}
                >
                  <circle cx={X} cy={Y} r={24} fill="transparent" />
                  <circle cx={X} cy={Y} r={showCard ? 16 : 14} fill={BROWN} stroke={LAND} strokeWidth={3} />
                  {showCard ? (
                    <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" aria-label="Directions to Greenpoint Facialist, 960 Manhattan Ave, 4th floor">
                      {card}
                    </a>
                  ) : (
                    <text
                      x={X + 20}
                      y={Y - 13}
                      fontSize={11}
                      fontWeight={600}
                      letterSpacing={1.4}
                      fill={BROWN}
                      stroke={LAND}
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      THE STUDIO
                    </text>
                  )}
                </g>
              )
            })()}

            {/* the highlighted spot's name card, drawn last so it sits on top */}
            {active &&
              (() => {
                const [x, y] = project(active.lat, active.lng)
                const X = px(x)
                const Y = py(y)
                const w = Math.max(textWidth(active.name, 15), textWidth('OPEN IN MAPS ↗', 10.5) + 20) + 36
                const h = 50
                const left = Math.min(Math.max(X - w / 2, box.x + 12), box.x + box.w - 12 - w)
                const top = Y - h - 24 < box.y + 12 ? Y + 24 : Y - h - 24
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
          </>
        )}
      </svg>

      {/* zoom controls */}
      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-full bg-cream/95 font-accent text-brownDeep shadow-sm ring-1 ring-brownDeep/15">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => zoomButton(1.8)}
          disabled={s >= MAX_ZOOM}
          className="h-9 w-9 text-lg leading-none transition-colors hover:bg-olive hover:text-cream disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-brownDeep"
        >
          +
        </button>
        <span className="mx-2 h-px bg-brownDeep/15" />
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => zoomButton(1 / 1.8)}
          disabled={!zoomed}
          className="h-9 w-9 text-lg leading-none transition-colors hover:bg-olive hover:text-cream disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-brownDeep"
        >
          −
        </button>
      </div>
      {zoomed && (
        <button
          type="button"
          onClick={() => {
            setAnimate(true)
            setView({ s: 1, tx: 0, ty: 0 })
          }}
          className="absolute left-3 top-3 rounded-full bg-cream/95 px-3 py-1.5 font-accent text-xs text-brownDeep shadow-sm ring-1 ring-brownDeep/15 transition-colors hover:bg-olive hover:text-cream"
        >
          Reset
        </button>
      )}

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
      {/* the street data's licence (ODbL) asks for a visible credit; kept as quiet as possible */}
      <figcaption className="absolute bottom-1.5 right-5 font-body text-[8px] tracking-wide text-brownDeep/30">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          © OSM
        </a>
      </figcaption>
    </figure>
  )
}
