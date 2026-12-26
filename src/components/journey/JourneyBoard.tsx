import type { Player } from '../../stores/playerStore'
import type { Composition } from '../../stores/studioProjects'
import { AREA_NAMES, journeyRecords } from '../../game/systems/journey'
import type { JourneyProgress,JourneyVault } from '../../game/systems/journey'
type Props={player:Player;vault:JourneyVault;projects:readonly Composition[]|null;progress:JourneyProgress;projectError?:string}
function Count({label,value}:{label:string;value:string|number}){return <div className="journey-stat"><span>{label}</span><strong>{value}</strong></div>}
export function FieldControls(){
  return <section className="journey-section"><h2>Field guide</h2>
    <div className="journey-controls-list">
      <div><kbd>WASD / ↑↓←→</kbd><p>Move through the district. On mobile, use the existing on-screen movement controls.</p></div>
      <div><kbd>E / INTERACT</kbd><p>Approach highlighted landmarks, citizens or station markers. Use the interaction button on mobile.</p></div>
      <div><kbd>V</kbd><p>Open SoundVault in Genesis or The Crib after Voices of Genesis; close the vault to keep exploring.</p></div>
      <div><kbd>ESC / CLOSE</kbd><p>Close the journey guide and return to the world. The guide does not complete objectives for you.</p></div>
    </div>
    <h3>Before leaving the world</h3><p>Save your compositions in the Studio. Use Save &amp; Exit to return to the main menu before managing your private cloud checkpoint, artist profile or releases. Unsaved arrangements and active sets are not saved.</p>
  </section>
}
export default function JourneyBoard({player,vault,projects,progress,projectError}:Props){
  const records=journeyRecords(player,vault,projects,progress)
  return <div className="journey-board">
    <section className="journey-section journey-hero">
      <div className="journey-intro"><span className="journey-kicker">YOUR LOCAL JOURNEY</span><h2>{player.alias}</h2><p>{progress.completed===progress.total?'All six story missions complete. Your creative journey continues.':'Continue the story or explore freely at your own pace.'}</p></div>
      <div className="journey-stat-grid">
        <Count label="Level" value={player.level}/><Count label="XP" value={player.xp}/><Count label="Credits" value={player.credits}/><Count label="Story" value={progress.completed+'/'+progress.total}/>
      </div>
      <div className="journey-meter-label"><span>Next level</span><span>{progress.xpToNext} XP remaining</span></div>
      <progress max={100} value={progress.xpWithin} className="journey-meter" aria-label="Progress to next level"/>
    </section>
    <div className="journey-columns">
      <section className="journey-section journey-story">
        <div className="journey-section-title"><h2>Story journey</h2><span>{progress.completed}/{progress.total}</span></div>
        <ol className="journey-timeline">{progress.missions.map(m=><li className={'journey-step '+m.status} key={m.id}>
          <span className="journey-step-symbol" aria-hidden="true">{m.status==='complete'?'✓':m.number}</span>
          <div><strong>{m.name}</strong><small>{m.status==='complete'?'Complete':m.status==='active'?'Current mission':'Locked by earlier story'}</small></div></li>)}</ol>
        <div className="journey-next"><span className="journey-kicker">{progress.objective.area?AREA_NAMES[progress.objective.area]:'FREE PLAY'}</span>
          <h3>{progress.objective.title}</h3><p>{progress.objective.detail}</p></div>
      </section>
      <section className="journey-section">
        <h2>Exploration & creation</h2>
        <div className="journey-stat-grid">
          <Count label="Landmarks" value={progress.locations+'/'+progress.locationTotal}/>
          <Count label="Citizens" value={progress.citizensMet+'/'+progress.citizenTotal}/>
          <Count label="Sound fragments" value={progress.capturedCount===null?'Unavailable':progress.capturedCount+'/'+progress.soundTotal}/>
          <Count label="Aligned signals" value={progress.aligned+'/'+progress.relayTotal}/>
          <Count label="Saved compositions" value={records.projectCount??'Unavailable'}/>
          <Count label="Rated sets" value={records.sets}/>
        </div>
        <div className="journey-record"><span>Personal best</span><strong>{records.bestLabel}</strong></div>
        {projectError&&<p className="journey-warning" role="alert">{projectError} Existing data was not changed.</p>}
        <h3>Milestones</h3>
        <p className="journey-subtle">Based on current saved evidence. No extra XP or credits are awarded; collection-dependent milestones can change if a project is deleted.</p>
        <ul className="journey-milestones">{records.milestones.map(m=><li key={m.label} className={m.achieved?'achieved':''}><span aria-hidden="true">{m.achieved?'✓':m.achieved===null?'—':'○'}</span><div><strong>{m.label}</strong><small>{m.description}</small></div><small>{m.achieved===null?'Unavailable':m.achieved?'Achieved':'Pending'}</small></li>)}</ul>
      </section>
    </div>
    <FieldControls/>
  </div>
}
