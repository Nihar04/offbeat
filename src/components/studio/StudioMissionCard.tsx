import { usePlayerStore } from '../../stores/playerStore'
import { missionUnlocked, newStudioMission, REQUIRED_BARS, REQUIRED_TRACKS, STUDIO_MISSION_ID, STUDIO_REWARD_CR, STUDIO_REWARD_XP } from '../../game/systems/studioMission'

interface Props {
  inConsole?: boolean
  activeTracks?: number
  bars?: number
  matchesCurrent?: boolean
}

const EMPTY_MISSION = newStudioMission()

export default function StudioMissionCard({inConsole=false,activeTracks=0,bars=0,matchesCurrent=false}: Props) {
  const player=usePlayerStore(s=>s.player)
  if(!player)return null
  const unlocked=missionUnlocked(player.completedMissions)
  const complete=player.completedMissions.includes(STUDIO_MISSION_ID)
  const progress=player.studioMission??EMPTY_MISSION
  if(!unlocked){
    return inConsole ? <section className="fc-panel studio-mission"><h2>MAKE YOUR FREQUENCY</h2><p>Complete Hunt the Unheard to unlock Mission 004. You can still create and save music.</p></section> : null
  }
  const played=complete||Boolean(progress.verifiedDraftKey)
  const objectives=[
    {label:'Enter The Crib',done:complete||progress.entered},
    {label:'Activate the Frequency Console',done:complete||progress.consoleOpened},
    {label:'Arrange three audible instrument tracks',done:complete||progress.arranged},
    {label:'Play four consecutive complete bars',done:played},
    {label:'Save the verified composition',done:complete},
  ]
  return <section className={(inConsole?'fc-panel':'hud-card')+' studio-mission'} aria-label="Mission 004 progress">
    <div className="studio-mission-heading"><small>MAIN STORY / 004</small><h2>Make Your Frequency</h2></div>
    <div className="studio-objectives">{objectives.map(item=><div className={'studio-objective'+(item.done?' done':'')} key={item.label}>
      <span aria-hidden="true">{item.done?'✓':'○'}</span><span>{item.label}</span>
    </div>)}</div>
    {inConsole&&!complete&&<>
      <div className="studio-mission-counts"><span>{Math.min(activeTracks,REQUIRED_TRACKS)}/{REQUIRED_TRACKS} audible tracks</span><span>{matchesCurrent?REQUIRED_BARS:Math.min(REQUIRED_BARS,bars)}/{REQUIRED_BARS} bars on current draft</span></div>
      <progress max={REQUIRED_BARS} value={matchesCurrent?REQUIRED_BARS:Math.min(REQUIRED_BARS,bars)} aria-label="Verified bars for current draft"/>
      <p className="studio-mission-hint">{matchesCurrent?'Verified! Name and save this exact composition.':played?'An earlier draft is verified. Restore that exact arrangement or play this draft for four full bars.':activeTracks<REQUIRED_TRACKS?'Enable at least three audible tracks, with master volume above zero and global mute off.':'Keep the arrangement unchanged for four full bars; stopping or editing restarts the bar count.'}</p>
    </>}
    <div className={'studio-reward'+(complete?' complete':'')}>
      <strong>{complete?'MISSION COMPLETED':'MISSION REWARD'}</strong><span>+{STUDIO_REWARD_XP} XP</span><span>+{STUDIO_REWARD_CR} CR</span>
    </div>
  </section>
}
