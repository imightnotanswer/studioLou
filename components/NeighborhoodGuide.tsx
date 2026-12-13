'use client'

import { useMemo, useState } from 'react'

import { GreenpointMap, type MapSpot } from './GreenpointMap'

type NeighborhoodSpot = MapSpot

interface NeighborhoodGuideProps {
    spots: NeighborhoodSpot[]
}

export default function NeighborhoodGuide({ spots }: NeighborhoodGuideProps) {
    // hovered = a preview while the mouse is over a name or marker; pinned = clicked/tapped, stays until another is picked
    const [hoveredSpot, setHoveredSpot] = useState<string | null>(null)
    const [pinnedSpot, setPinnedSpot] = useState<string | null>(null)

    const groupedSpots = useMemo(() => {
        const midpoint = Math.ceil(spots.length / 2)
        return [spots.slice(0, midpoint), spots.slice(midpoint)]
    }, [spots])

    const canHover = () => window.matchMedia('(hover: hover)').matches
    // a click always pins (clicking the same name again keeps it); clicking empty map clears it
    const pin = (name: string | null) => setPinnedSpot(name)
    const shown = hoveredSpot ?? pinnedSpot

    return (
        <div className="flex flex-col md:flex-row md:items-start md:gap-14">
            <div className="text-brownDeep/90 text-sm md:text-base leading-relaxed grid grid-cols-2 gap-x-6 gap-y-2 text-center md:text-left max-w-xl md:max-w-none md:gap-x-10 mx-auto md:mx-0 justify-items-center md:justify-items-start">
                {groupedSpots.map((column, columnIndex) => (
                    <div key={columnIndex} className="flex flex-col gap-y-2 min-w-[7.5rem] md:min-w-[8.5rem]">
                        {column.map((spot) => {
                            const isActive = shown === spot.name
                            return (
                                <span
                                    key={spot.name}
                                    role="button"
                                    tabIndex={0}
                                    aria-pressed={pinnedSpot === spot.name}
                                    onClick={() => pin(spot.name)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault()
                                            pin(spot.name)
                                        }
                                    }}
                                    onMouseEnter={() => canHover() && setHoveredSpot(spot.name)}
                                    onMouseLeave={() => setHoveredSpot(null)}
                                    className={`block transition-all duration-200 cursor-pointer ${isActive ? 'font-semibold text-olive' : 'font-normal text-brownDeep/80'
                                        }`}
                                >
                                    {spot.name}
                                </span>
                            )
                        })}
                    </div>
                ))}
            </div>
            <div className="mt-6 w-full md:mt-0 md:self-start md:flex-shrink-0 md:w-[360px] lg:w-[400px] md:ml-10 lg:ml-14">
                <div className="mx-auto aspect-square w-full max-w-xl md:max-w-md lg:max-w-sm">
                    <GreenpointMap
                        spots={spots}
                        studio="marker"
                        activeSpot={shown}
                        onSpotHover={(name) => (name === null || canHover()) && setHoveredSpot(name)}
                        onSpotSelect={pin}
                    />
                </div>
            </div>
        </div>
    )
}

