import JourneyWaypoint,{JourneyMapLegend} from '../journey/JourneyWaypoint'
import type {MapWaypoint} from '../../game/systems/journey'
import { useEffect, useState } from 'react'
import { CRIB_WIDTH, CRIB_HEIGHT, CRIB_EQUIPMENT, CRIB_SPAWN, CRIB_EXIT, cribColor } from '../../game/systems/cribLayout'
import { worldEvents, lastPublishedPosition } from '../../game/systems/worldEvents'
import type { PlayerPosition } from '../../game/systems/worldEvents'

export default function CribMinimap({waypoint}:{waypoint?:MapWaypoint|null}={}) {
  const [position, setPosition] = useState<PlayerPosition>(CRIB_SPAWN)
  useEffect(() => {
    const update = (event: Event) => setPosition((event as CustomEvent<PlayerPosition>).detail)
    worldEvents.addEventListener('crib-position', update)
    const latest=lastPublishedPosition('crib')
    if(latest)setPosition(latest)
    return () => worldEvents.removeEventListener('crib-position', update)
  }, [])
  return <div className="minimap">
    <div className="minimap-header"><span>CRIB / FLOOR PLAN</span><span>N ↑</span></div>
    <svg viewBox={`0 0 ${CRIB_WIDTH} ${CRIB_HEIGHT}`} role="img" aria-label="The Crib floor plan showing your position">
      <rect width={CRIB_WIDTH} height={CRIB_HEIGHT} fill="#10111a"/>
      <rect x="20" y="20" width={CRIB_WIDTH-40} height={CRIB_HEIGHT-40} stroke="#9875ff" strokeWidth="4" fill="none"/>
      {CRIB_EQUIPMENT.map(item => <g key={item.label}>
        <rect x={item.x-item.width/2} y={item.y-item.height/2} width={item.width} height={item.height} fill={cribColor(item.color)} fillOpacity=".15" stroke={cribColor(item.color)} strokeWidth="4" rx="8"/>
        <text x={item.x} y={item.y+8} textAnchor="middle" fontSize={item.label.startsWith("MONITOR") ? 14 : 19} fill={cribColor(item.color)}>{item.label==='FREQUENCY CONSOLE'?'CONSOLE':item.label.startsWith('MONITOR')?'MONITOR':item.label}</text>
      </g>)}
      <text x={CRIB_EXIT.x} y={CRIB_EXIT.y+28} textAnchor="middle" fontSize="25" fill="#c6ff48">EXIT</text>
      <JourneyWaypoint target={waypoint} radius={38}/>
      <circle cx={position.x} cy={position.y} r="26" fill="#ffffff25" stroke="#ffffff80" strokeWidth="3"/>
      <circle cx={position.x} cy={position.y} r="11" fill="white"/>
    </svg>
      <JourneyMapLegend target={waypoint}/>
    <div className="minimap-footer"><span>● YOU</span><span>X:{Math.round(position.x)} Y:{Math.round(position.y)}</span></div>
  </div>
}
