import type { MapWaypoint } from '../../game/systems/journey'
export default function JourneyWaypoint({target,radius=48}:{target:MapWaypoint|null|undefined;radius?:number}){
  if(!target)return null
  return <g pointerEvents="none" aria-hidden="true">
    <circle cx={target.x} cy={target.y} r={radius} fill="#c6ff4818" stroke="#10141b" strokeWidth={radius*.20}/>
    <circle cx={target.x} cy={target.y} r={radius} fill="none" stroke="#c6ff48" strokeWidth={radius*.11} strokeDasharray={radius*.30+' '+radius*.18}/>
    <path d={`M ${target.x} ${target.y-radius*.32} L ${target.x+radius*.32} ${target.y} L ${target.x} ${target.y+radius*.32} L ${target.x-radius*.32} ${target.y} Z`} fill="#c6ff48" stroke="#10141b" strokeWidth={radius*.09}/>
  </g>
}
export function JourneyMapLegend({target}:{target:MapWaypoint|null|undefined}){
  return target?<div className="journey-map-legend"><span aria-hidden="true">◆</span> Objective: {target.label}</div>:null
}
