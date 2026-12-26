import JourneyWaypoint,{JourneyMapLegend} from '../journey/JourneyWaypoint'
import type {MapWaypoint} from '../../game/systems/journey'
import { useEffect, useState } from 'react'
import { CLUB_WIDTH, CLUB_HEIGHT, CLUB_SPAWN, CLUB_FLOOR, CLUB_FIXTURES, CLUB_STATIONS } from '../../game/systems/clubLayout'
import { worldEvents, lastPublishedPosition } from '../../game/systems/worldEvents'
import type { PlayerPosition } from '../../game/systems/worldEvents'

const hex=(color:number)=>'#'+color.toString(16).padStart(6,'0')
export default function ClubMinimap({waypoint}:{waypoint?:MapWaypoint|null}={}){
  const [position,setPosition]=useState<PlayerPosition>(CLUB_SPAWN)
  useEffect(()=>{
    const update=(event:Event)=>setPosition((event as CustomEvent<PlayerPosition>).detail)
    worldEvents.addEventListener('club-position',update)
    const latest=lastPublishedPosition('club')
    if(latest)setPosition(latest)
    return ()=>worldEvents.removeEventListener('club-position',update)
  },[])
  return <div className="minimap">
    <div className="minimap-header"><span>UNDERGROUND / FLOOR PLAN</span><span>N ↑</span></div>
    <svg viewBox={`0 0 ${CLUB_WIDTH} ${CLUB_HEIGHT}`} role="img" aria-label="Underground floor plan with your position">
      <rect width={CLUB_WIDTH} height={CLUB_HEIGHT} fill="#111019"/>
      <rect x="20" y="20" width={CLUB_WIDTH-40} height={CLUB_HEIGHT-40} fill="none" stroke="#ff4f9a" strokeWidth="5"/>
      <rect {...CLUB_FLOOR} rx="16" fill="#9875ff25" stroke="#9875ff" strokeWidth="4"/>
      {CLUB_FIXTURES.map(f=><g key={f.id}>
        <rect x={f.x-f.width/2} y={f.y-f.height/2} width={f.width} height={f.height} rx="8" fill={hex(f.color)} fillOpacity=".16" stroke={hex(f.color)} strokeWidth="4"/>
        <text x={f.x} y={f.y+8} fontSize={f.id.startsWith('speaker')?22:23} textAnchor="middle" fill={hex(f.color)}>{f.label}</text>
      </g>)}
      {CLUB_STATIONS.map(s=><circle key={s.id} cx={s.x} cy={s.y} r="12" fill={hex(s.color)}/>)}
      <text x="550" y="403" fontSize="32" textAnchor="middle" fill="#b8a1ff">DANCE FLOOR</text>
      <text x="550" y="763" fontSize="24" textAnchor="middle" fill="#c6ff48">EXIT</text>
      <JourneyWaypoint target={waypoint} radius={44}/>
      <circle cx={position.x} cy={position.y} r="26" fill="#ffffff25" stroke="#ffffff80" strokeWidth="3"/>
      <circle cx={position.x} cy={position.y} r="11" fill="#ffffff"/>
    </svg>
      <JourneyMapLegend target={waypoint}/>
    <div className="minimap-footer"><span>● YOU</span><span>X:{Math.round(position.x)} Y:{Math.round(position.y)}</span></div>
  </div>
}
