import { usePlayerStore } from '../../stores/playerStore'
import { gradeForScore } from '../../game/systems/clubRating'
import { newNightMission, nightMissionStage, qualifiedNightScore, NIGHT_REQUIRED_SCORE, NIGHT_REWARD_XP, NIGHT_REWARD_CR } from '../../game/systems/nightMission'
import '../../styles/club.css'

const empty=newNightMission()

export default function NightMissionCard({embedded=false}:{embedded?:boolean}){
  const player=usePlayerStore(s=>s.player)
  if(!player)return null
  const progress=player.nightMission??empty
  const stage=nightMissionStage(player.completedMissions,progress,player.clubPerformance)
  const complete=stage==='complete'
  const qualified=qualifiedNightScore(player.clubPerformance)
  const best=player.clubPerformance?.bestScore??null
  const objectives=[
    {title:'Enter The Underground',done:complete||progress.entered},
    {title:'Check in at the venue',done:complete||progress.checkedIn},
    {title:'Earn a B or higher in a rated set',done:complete||qualified!==null},
    {title:'Claim your reward at check-in',done:complete},
  ]
  const hint=stage==='locked'?'Complete Make Your Frequency to unlock this mission.'
    :stage==='enter'?'Find the pink club entrance by the northeast building in Genesis.'
    :stage==='check-in'?'Walk to the amber check-in marker at the southwest side of the club.'
    :stage==='perform'?`Finish a 12-bar rated set with at least ${NIGHT_REQUIRED_SCORE}/100. Practice does not count.`
    :stage==='claim'?'Qualification confirmed. Return to check-in to claim your reward.'
    :'Headliner status earned. The Underground is yours to perform in.'
  return <section className={`night-mission ${embedded?'night-mission-embedded':'hud-card'}`} aria-label="Mission 005 — Own the Night">
    <div className="night-mission-heading">
      <div><small>MAIN STORY / 005</small><h2>Own the Night</h2></div>
      <span className={complete?'night-mission-badge complete':'night-mission-badge'}>{complete?'HEADLINER':stage==='locked'?'LOCKED':'ACTIVE'}</span>
    </div>
    {stage!=='locked'&&<div className="night-mission-objectives">
      {objectives.map(objective=><div key={objective.title} className={objective.done?'night-objective done':'night-objective'}>
        <span aria-hidden="true">{objective.done?'✓':'○'}</span><span>{objective.title}</span>
      </div>)}
    </div>}
    <p>{hint}</p>
    {stage!=='locked'&&<div className="night-best">
      <span>{complete?'Qualification at completion':'Personal best'}</span>
      <strong>{complete&&progress.completedScore!==null?`${gradeForScore(progress.completedScore)} · ${progress.completedScore}/100`:best===null?'Unrated':`${gradeForScore(best)} · ${best}/100`}</strong>
    </div>}
    <div className={`night-mission-reward ${complete?'claimed':''}`}>
      <strong>{complete?'MISSION COMPLETE':'MISSION REWARD'}</strong>
      <span>+{NIGHT_REWARD_XP} XP</span><span>+{NIGHT_REWARD_CR} CR</span>
    </div>
  </section>
}
