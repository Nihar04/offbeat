import JourneyWaypoint,{JourneyMapLegend} from '../journey/JourneyWaypoint'
import type {MapWaypoint} from '../../game/systems/journey'
import { useEffect,useState } from 'react'
import { RELAY_WIDTH,RELAY_HEIGHT,RELAY_SPAWN,RELAY_FIXTURES,RELAY_STATIONS,relaySignalAt } from '../../game/systems/relayLayout'
import { worldEvents, lastPublishedPosition } from '../../game/systems/worldEvents'
import type { PlayerPosition } from '../../game/systems/worldEvents'
import { usePlayerStore } from '../../stores/playerStore'
const hex=(color:number)=>'#'+color.toString(16).padStart(6,'0')
export default function RelayMinimap({waypoint}:{waypoint?:MapWaypoint|null}={}){
  const [position,setPosition]=useState<PlayerPosition>(RELAY_SPAWN)
  const tuned=usePlayerStore(s=>s.player?.relayMission?.tuned)
  useEffect(()=>{
    const receive=(event:Event)=>setPosition((event as CustomEvent<PlayerPosition>).detail)
    worldEvents.addEventListener('relay-position',receive)
    const latest=lastPublishedPosition('relay')
    if(latest)setPosition(latest)
    return()=>worldEvents.removeEventListener('relay-position',receive)
  },[])
  return <div className="minimap">
    <div className="minimap-header"><span>THE RELAY / DISTRICT 01</span><span>N ↑</span></div>
    <svg viewBox={`0 0 ${RELAY_WIDTH} ${RELAY_HEIGHT}`} role="img" aria-label="Relay district map, transit gate, three signal sites, relay console and current position">
      <rect width={RELAY_WIDTH} height={RELAY_HEIGHT} fill="#101922"/>
      <rect x="680" width="240" height={RELAY_HEIGHT} fill="#253641"/>
      <rect y="450" width={RELAY_WIDTH} height="180" fill="#253641"/>
      {RELAY_FIXTURES.map(f=><rect key={f.id} x={f.x-f.width/2} y={f.y-f.height/2} width={f.width} height={f.height} rx="12" fill={hex(f.color)} fillOpacity=".15" stroke={hex(f.color)} strokeWidth="5"/>)}
      {RELAY_STATIONS.map(s=>{const signal=relaySignalAt(s.id),color=signal&&tuned?.includes(signal.id)?'#c6ff48':hex(s.color);return <g key={s.id}><circle cx={s.x} cy={s.y} r="35" fill={color} fillOpacity=".15" stroke={color} strokeWidth="5"/><circle cx={s.x} cy={s.y} r="13" fill={color}/><text x={s.x} y={s.y+70} textAnchor="middle" fontSize="34" fill={color}>{signal?signal.role:s.id==='relay-exit'?'EXIT':'RELAY'}</text></g>})}
      <JourneyWaypoint target={waypoint} radius={62}/>
      <circle cx={position.x} cy={position.y} r="43" fill="#ffffff20" stroke="#fff" strokeOpacity=".6" strokeWidth="5"/>
      <circle cx={position.x} cy={position.y} r="18" fill="white"/>
    </svg>
      <JourneyMapLegend target={waypoint}/>
    <div className="minimap-footer"><span>● YOU · ALIGNED: LIME</span><span>X:{Math.round(position.x)} Y:{Math.round(position.y)}</span></div>
  </div>
}
