import JourneyWaypoint,{JourneyMapLegend} from './journey/JourneyWaypoint'
import type {MapWaypoint} from '../game/systems/journey'

import { useEffect, useState } from 'react'
import { worldEvents, lastPublishedPosition } from '../game/systems/worldEvents'
import { CLUB_ENTRANCE } from '../game/systems/clubLayout'
import { RELAY_ENTRANCE } from '../game/systems/relayLayout'

import type {
  PlayerPosition,
} from '../game/systems/worldEvents'

const buildings = [
  {
    x: 180, y: 160,
    color: '#9875ff',
    name: 'LAB',
  },
  {
    x: 1300, y: 160,
    color: '#ff4f9a',
    name: 'CLUB',
  },
  {
    x: 180, y: 940,
    color: '#48d8ff',
    name: 'SAMPLES',
  },
  {
    x: 1300, y: 940,
    color: '#ffbd59',
    name: 'CRIB',
  },
]

export default function Minimap({waypoint}:{waypoint?:MapWaypoint|null}={}) {
  const [position, setPosition] =
    useState<PlayerPosition>({
      x: 1000,
      y: 920,
    })

  useEffect(() => {
    const handlePosition = (event: Event) => {
      setPosition(
        (event as CustomEvent<PlayerPosition>)
          .detail,
      )
    }

    worldEvents.addEventListener(
      'player-position',
      handlePosition,
    )
    const latest=lastPublishedPosition('genesis')
    if(latest)setPosition(latest)

    return () => {
      worldEvents.removeEventListener(
        'player-position',
        handlePosition,
      )
    }
  }, [])

  return (
    <div className="minimap">
      <div className="minimap-header">
        <span>DISTRICT SCANNER</span>
        <span>N ↑</span>
      </div>

      <svg
        viewBox="0 0 2000 1400"
        role="img"
        aria-label="Map of Genesis showing your position"
      >
        <rect
          width="2000"
          height="1400"
          fill="#0c0d15"
        />

        <rect
          x="0"
          y="590"
          width="2000"
          height="220"
          fill="#292b3a"
        />

        <rect
          x="890"
          y="0"
          width="220"
          height="1400"
          fill="#292b3a"
        />

        {buildings.map((building) => (
          <g key={building.name}>
            <rect
              x={building.x}
              y={building.y}
              width="520"
              height="300"
              rx="15"
              fill={building.color}
              fillOpacity="0.15"
              stroke={building.color}
              strokeWidth="8"
            />

            <text
              x={building.x + 260}
              y={building.y + 165}
              textAnchor="middle"
              fontSize="72"
              fontFamily="monospace"
              fill={building.color}
            >
              {building.name}
            </text>
          </g>
        ))}

        <circle
          cx="1000"
          cy="700"
          r="110"
          fill="#c6ff4815"
          stroke="#c6ff48"
          strokeWidth="8"
        />

        <circle
          cx="1000"
          cy="700"
          r="30"
          fill="#c6ff48"
        />

        <circle cx={CLUB_ENTRANCE.x} cy={CLUB_ENTRANCE.y} r="42" fill="#ff4f9a25" stroke="#ff4f9a" strokeWidth="7"/>
        <circle cx={CLUB_ENTRANCE.x} cy={CLUB_ENTRANCE.y} r="14" fill="#ff4f9a"/>
        <text x={CLUB_ENTRANCE.x} y={CLUB_ENTRANCE.y+94} fill="#ff4f9a" fontSize="32" textAnchor="middle">ENTRY</text>

        <circle cx={RELAY_ENTRANCE.x} cy={RELAY_ENTRANCE.y} r="42" fill="#38e2c030" stroke="#38e2c0" strokeWidth="7"/>
        <circle cx={RELAY_ENTRANCE.x} cy={RELAY_ENTRANCE.y} r="14" fill="#38e2c0"/>
        <text x={RELAY_ENTRANCE.x} y={RELAY_ENTRANCE.y-58} fill="#38e2c0" fontSize="34" textAnchor="middle">RELAY</text>

      <JourneyWaypoint target={waypoint} radius={86}/>
        <circle
          cx={position.x}
          cy={position.y}
          r="85"
          fill="#ffffff15"
          stroke="#ffffff55"
          strokeWidth="5"
        />

        <circle
          cx={position.x}
          cy={position.y}
          r="35"
          fill="white"
        />
      </svg>
      <JourneyMapLegend target={waypoint}/>

      <div className="minimap-footer">
        <span>● YOU</span>

        <span className="map-coordinates">
          X:{Math.round(position.x)}
          {' '}
          Y:{Math.round(position.y)}
        </span>
      </div>
    </div>
  )
}
