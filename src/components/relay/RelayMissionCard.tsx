import { usePlayerStore } from '../../stores/playerStore'
import { newRelayProgress, relayStage, tunedRelayCount, RELAY_REWARD_XP, RELAY_REWARD_CR } from '../../game/systems/relayMission'
import { RELAY_SIGNALS } from '../../game/systems/relayLayout'
import '../../styles/relay.css'

const empty=newRelayProgress()
export default function RelayMissionCard(){
  const player=usePlayerStore(s=>s.player)
  if(!player)return null
  const progress=player.relayMission??empty
  const stage=relayStage(player.completedMissions,progress)
  const hint=stage==='locked'?'Complete Own the Night to unlock the southern transit gate.'
    :stage==='enter'?'Travel south along the central road in Genesis and use the teal Relay Transit Gate.'
    :stage==='tune'?'Explore the three signal sites. Tune each channel until its strength reaches 100%.'
    :stage==='restore'?'Return to the gold Transmission Console and reconstruct the three-part signal.'
    :'The transmission is restored. Return any time to preview the recovered sounds.'
  return <section className="hud-card relay-mission" aria-label="Mission 006 Beyond the Static">
    <header className="relay-card-heading"><div><small>MAIN STORY / 006</small><h2>Beyond the Static</h2></div><span>{stage==='locked'?'LOCKED':stage==='complete'?'RESTORED':'ACTIVE'}</span></header>
    <p>{hint}</p>
    {stage!=='locked'&&<>
      <div className="relay-objectives">
        <span className={progress.entered?'done':''}>{progress.entered?'✓':'○'} Enter The Relay</span>
        {RELAY_SIGNALS.map(signal=><span className={progress.tuned.includes(signal.id)?'done':''} key={signal.id}>{progress.tuned.includes(signal.id)?'✓':'○'} Align {signal.station.name}</span>)}
        <span className={stage==='complete'?'done':''}>{stage==='complete'?'✓':'○'} Restore transmission</span>
      </div>
      <div className="relay-tune-summary"><span>FIELD SIGNALS</span><strong>{tunedRelayCount(progress)}/{RELAY_SIGNALS.length}</strong></div>
    </>}
    <div className="relay-reward"><span>{stage==='complete'?'REWARD CLAIMED':'MISSION REWARD'}</span><strong>+{RELAY_REWARD_XP} XP · +{RELAY_REWARD_CR} CR</strong></div>
  </section>
}
