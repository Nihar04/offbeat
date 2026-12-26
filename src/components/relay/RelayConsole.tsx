import { useEffect,useRef,useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { sampleEngine } from '../../audio/sampleEngine'
import { RELAY_SIGNAL_IDS,RELAY_SIGNALS,relaySignal } from '../../game/systems/relayLayout'
import type { RelaySignalId } from '../../game/systems/relayLayout'
import { newRelayProgress,tunedRelayCount,correctRelaySequence,RELAY_MISSION_ID,RELAY_REWARD_CR,RELAY_REWARD_XP } from '../../game/systems/relayMission'
import RelayDialog,{relayStationAuthorized} from './RelayDialog'
const empty=newRelayProgress()
interface Props{ownerId:string;muted:boolean;onClose:()=>void}
export default function RelayConsole({ownerId,muted,onClose}:Props){
  const player=usePlayerStore(s=>s.player)
  const progress=player?.relayMission??empty
  const restored=!!player&&player.id===ownerId&&player.completedMissions.includes(RELAY_MISSION_ID)
  const [order,setOrder]=useState<RelaySignalId[]>([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const live=useRef(false),generation=useRef(0),lock=useRef(false)
  useEffect(()=>{live.current=true;return()=>{live.current=false;generation.current++}},[])
  const sequence=restored?[...RELAY_SIGNAL_IDS]:order
  const allTuned=tunedRelayCount(progress)===RELAY_SIGNAL_IDS.length
  const authorized=relayStationAuthorized(ownerId)
  function choose(id:RelaySignalId){
    if(restored||!authorized||!progress.tuned.includes(id)||sequence.includes(id)||sequence.length>=3)return
    sampleEngine.stopAll();generation.current++;lock.current=false;setBusy(false);setOrder(previous=>previous.includes(id)||previous.length>=3?previous:[...previous,id]);setError('')
  }
  function clear(){
    sampleEngine.stopAll();generation.current++;lock.current=false;setBusy(false);setOrder([]);setError('')
  }
  async function preview(){
    if(!authorized||muted||lock.current||sequence.length!==3||!sequence.every(id=>progress.tuned.includes(id)))return
    lock.current=true;setBusy(true);setError('')
    const token=++generation.current
    try{
      sampleEngine.stopAll()
      const ctx=await sampleEngine.unlock()
      if(!live.current||generation.current!==token||!relayStationAuthorized(ownerId))return
      const start=ctx.currentTime+.04
      sequence.forEach((id,i)=>{const signal=relaySignal(id);if(signal)sampleEngine.schedule(signal.sound,{},start+i*.86)})
    }catch(cause){if(live.current&&generation.current===token)setError(cause instanceof Error?cause.message:'Cannot preview the transmission.')}
    finally{if(live.current&&generation.current===token){lock.current=false;setBusy(false)}}
  }
  function restore(){
    if(restored||!authorized||!allTuned)return
    setError('')
    if(!correctRelaySequence(order)){setError('Sequence mismatch. Begin with rhythm, then carrier, and close with atmosphere.');return}
    sampleEngine.stopAll();generation.current++;lock.current=false;setBusy(false)
    try{if(!usePlayerStore.getState().completeRelayMission(ownerId,order))setError('The relay could not be restored. Check your signal alignment.')}
    catch(cause){setError(cause instanceof Error?cause.message:'The mission could not be saved.')}
  }
  return <RelayDialog title="Transmission Console" kicker="THE RELAY / MAIN ARRAY" onClose={onClose}>
    {restored?<div className="relay-success" role="status"><strong>THE RELAY IS ONLINE.</strong><span>Beyond the Static complete. Your transmission is stored; the reward can only be claimed once.</span></div>
    :<p>{allTuned?'Reconstruct the original transmission: begin with rhythm, connect the tonal carrier, and close with atmosphere.':`Align all three field signals before restoring this console. ${tunedRelayCount(progress)}/3 signals aligned.`}</p>}
    <div className="relay-signal-options">
      {RELAY_SIGNALS.map(signal=><button type="button" className="relay-secondary" key={signal.id} disabled={restored||!authorized||!progress.tuned.includes(signal.id)||sequence.includes(signal.id)||sequence.length>=3} onClick={()=>choose(signal.id)} style={{borderColor:signal.sound.color}}>
        <span>{signal.role}</span><strong>{signal.station.name}</strong><small>{progress.tuned.includes(signal.id)?'ALIGNED':'NOT ALIGNED'}</small>
      </button>)}
    </div>
    <div className="relay-sequence" aria-label="Selected transmission order">
      {[0,1,2].map(i=><div key={i}><small>PART {i+1}</small><strong>{sequence[i]?relaySignal(sequence[i])?.station.name:'—'}</strong></div>)}
    </div>
    <div className="relay-action-row">
      {!restored&&<button type="button" className="relay-secondary" disabled={!order.length} onClick={clear}>CLEAR ORDER</button>}
      <button type="button" className="relay-secondary" disabled={muted||busy||!authorized||sequence.length!==3} onClick={()=>void preview()}>{busy?'STARTING…':muted?'PREVIEW (MUTED)':'PREVIEW TRANSMISSION'}</button>
    </div>
    {!restored&&<button type="button" className="relay-primary" disabled={!allTuned||sequence.length!==3||!authorized} onClick={restore}>RESTORE RELAY · +{RELAY_REWARD_XP} XP / +{RELAY_REWARD_CR} CR</button>}
    {error&&<p className="relay-error" role="alert">{error}</p>}
    <p className="relay-knowledge">These three original field sounds form the Relay transmission. They are separate from the six SoundVault studio instruments.</p>
  </RelayDialog>
}
