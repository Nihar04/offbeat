import { useSyncExternalStore } from 'react'
import { getCrowdSnapshot, subscribeCrowd } from '../../game/systems/clubCrowdFeed'
import { moodText } from '../../game/systems/clubCrowd'
import { CLUB_FLOOR } from '../../game/systems/clubLayout'
import '../../styles/club.css'

const hex=(value:number)=>'#'+value.toString(16).padStart(6,'0')
const pct=(value:number)=>Math.round(value*100)

export default function ClubCrowdPanel({compact=false}:{compact?:boolean}){
  const frame=useSyncExternalStore(subscribeCrowd,getCrowdSnapshot,getCrowdSnapshot)
  return <section className={`club-audience ${compact?'club-audience-compact':''}`} aria-label="Live audience">
    <div className="club-audience-heading">
      <div><span>LIVE AUDIENCE</span><h2>{moodText(frame.mood)}</h2></div>
      <strong>{frame.total} <small>guests</small></strong>
    </div>
    {!compact&&<div className="club-audience-floor" role="img" aria-label={`${frame.engaged} of ${frame.total} audience members moving to the mix`}>
      {frame.members.map(member=><span key={member.id} className={`club-audience-person ${member.pose}`} aria-hidden="true" style={{
        left:`${(member.x-CLUB_FLOOR.x)/CLUB_FLOOR.width*100}%`,
        top:`${(member.y-member.lift-CLUB_FLOOR.y)/CLUB_FLOOR.height*100}%`,
        color:hex(member.color),
      }}><i style={{background:hex(member.skin)}}/></span>)}
    </div>}
    <div className="club-audience-stats">
      <label><span>Crowd energy</span><b>{pct(frame.energy)}%</b><meter aria-label="Crowd energy" min={0} max={1} value={frame.energy}/></label>
      <div><span>Moving to the mix</span><b>{frame.engaged}/{frame.total}</b></div>
    </div>
    {!compact&&<p>Sustained audible music builds crowd energy.</p>}
  </section>
}
