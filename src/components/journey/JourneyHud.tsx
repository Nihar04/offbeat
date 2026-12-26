import type { JourneyProgress } from '../../game/systems/journey'
import { routeForArea } from '../../game/systems/journey'
import type { WorldArea } from '../../game/systems/worldEvents'
export default function JourneyHud({progress,area,showWaypoint,onToggle,onOpen,disabled}:{progress:JourneyProgress;area:WorldArea;showWaypoint:boolean;onToggle:()=>void;onOpen:()=>void;disabled:boolean}){
  const route=routeForArea(progress.objective,area)
  return <section className="hud-card journey-hud" aria-label="Next story objective">
    <div className="journey-hud-top"><span className="hud-label">{progress.next?'STORY / '+progress.next.number:'STORY COMPLETE'}</span><span className="journey-count">{progress.completed}/{progress.total}</span></div>
    <progress className="journey-meter" max={progress.total} value={progress.completed} aria-label="Story missions completed"/>
    <div className="journey-hud-objective" aria-live="polite"><h2>{progress.objective.title}</h2><p>{progress.objective.detail}</p>
    {progress.objective.area&&<p className="journey-route">{route.hint}</p>}</div>
    <div className="journey-hud-actions">
      <button type="button" className="exit-button" onClick={onOpen} disabled={disabled}>OPEN JOURNEY</button>
      {progress.objective.area&&<button type="button" className="exit-button" aria-pressed={showWaypoint} onClick={onToggle} disabled={disabled}>{showWaypoint?'HIDE WAYPOINT':'SHOW WAYPOINT'}</button>}
    </div>
  </section>
}
