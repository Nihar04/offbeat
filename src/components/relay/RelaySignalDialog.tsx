import { useEffect,useRef,useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { sampleEngine } from '../../audio/sampleEngine'
import { relayStrength } from '../../game/systems/relayMission'
import type { RelaySignal } from '../../game/systems/relayLayout'
import RelayDialog,{relayStationAuthorized} from './RelayDialog'

interface Props{ownerId:string;signal:RelaySignal;muted:boolean;onClose:()=>void}
export default function RelaySignalDialog({ownerId,signal,muted,onClose}:Props){
  const player=usePlayerStore(s=>s.player)
  const tuned=!!player&&player.id===ownerId&&!!player.relayMission?.tuned.includes(signal.id)
  const [channel,setChannel]=useState(tuned?signal.channel:1)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const live=useRef(false)
  useEffect(()=>{live.current=true;return()=>{live.current=false}},[])
  const strength=relayStrength(signal.id,channel)
  async function preview(){
    if(!relayStationAuthorized(ownerId)||busy||muted)return
    setBusy(true);setError('')
    try{
      sampleEngine.stopAll()
      await sampleEngine.play(signal.sound,{pitch:Math.max(-12,Math.min(12,(channel-signal.channel)*2))})
    }catch(cause){if(live.current)setError(cause instanceof Error?cause.message:'Cannot play this signal.')}
    finally{if(live.current)setBusy(false)}
  }
  function align(){
    if(!relayStationAuthorized(ownerId)||strength!==100||tuned)return
    setError('')
    try{if(!usePlayerStore.getState().tuneRelaySignal(ownerId,signal.id,channel))setError('The signal could not be aligned. Check your channel and mission progress.')}
    catch(cause){setError(cause instanceof Error?cause.message:'Signal progress could not be saved.')}
  }
  return <RelayDialog title={signal.station.name} kicker={'THE RELAY / '+signal.role} onClose={onClose}>
    <p>{signal.sound.description}</p>
    <div className="relay-signal-band" style={{borderColor:signal.sound.color}}>
      <small>{tuned?'SIGNAL ALIGNED':'FIELD SIGNAL / TUNE RECEIVER'}</small>
      <div className="relay-strength"><strong>{strength}%</strong><span>signal strength</span></div>
      <progress value={strength} max={100} aria-label="Signal strength"/>
      <div className="relay-channel-display"><label htmlFor="relay-channel">CHANNEL {channel.toString().padStart(2,'0')}</label><span>{tuned?'LOCKED ON':strength===100?'MATCH FOUND':'SEARCHING'}</span></div>
      <input id="relay-channel" type="range" min={1} max={9} step={1} value={channel} disabled={tuned} onChange={e=>{setChannel(Number(e.target.value));setError('');sampleEngine.stopAll()}}/>
      <div className="relay-channel-display"><span>01</span><span>09</span></div>
      <p>{tuned?'The field signal is stored for the new district.':strength===100?'The carrier is stable. Align this signal to save it.':'Move through the channels and use the strength meter to find the stable signal. Audio is optional.'}</p>
    </div>
    <div className="relay-action-row">
      <button type="button" className="relay-secondary" disabled={busy||muted||!relayStationAuthorized(ownerId)} onClick={()=>void preview()}>{busy?'STARTING…':muted?'PREVIEW (MUTED)':'PREVIEW SIGNAL'}</button>
      {!tuned&&<button type="button" className="relay-primary" disabled={strength!==100||!relayStationAuthorized(ownerId)} onClick={align}>ALIGN SIGNAL</button>}
    </div>
    {tuned&&<div className="relay-success" role="status"><strong>FIELD SIGNAL ALIGNED</strong><span>{signal.hint}</span></div>}
    <p className="relay-knowledge">{signal.sound.knowledge}</p>
    {error&&<p className="relay-error" role="alert">{error}</p>}
  </RelayDialog>
}
