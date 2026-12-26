import { useEffect,useMemo,useRef } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { useStudioStore } from '../../stores/studioStore'
import { createPassport } from '../../game/systems/sonicPassport'
import { SONIC_ARCHETYPES } from '../../game/systems/sonicDNA'
import PassportShare from './PassportShare'
import WavExportPanel from './WavExportPanel'
import '../../styles/passport.css'

interface Props{ownerId:string;onClose:()=>void}
export default function SonicPassport({ownerId,onClose}:Props){
  const ref=useRef<HTMLDialogElement>(null)
  const player=usePlayerStore(s=>s.player)
  const inWorld=usePlayerStore(s=>s.inWorld)
  const vaultOwner=useSoundStore(s=>s.ownerId)
  const captured=useSoundStore(s=>s.captured)
  const studioOwner=useStudioStore(s=>s.ownerId)
  const projects=useStudioStore(s=>s.projects)
  const error=useStudioStore(s=>s.error)
  const bindOwner=useStudioStore(s=>s.bindOwner)
  useEffect(()=>{
    const element=ref.current
    if(element&&!element.open)element.showModal()
    return()=>{if(element?.open)element.close()}
  },[])
  useEffect(()=>{if(inWorld&&player?.id===ownerId)bindOwner(ownerId)},[ownerId,inWorld,player?.id,bindOwner])
  const passport=useMemo(()=>{
    if(!inWorld||!player||player.id!==ownerId||vaultOwner!==ownerId||studioOwner!==ownerId||error)return null
    return createPassport(player,{ownerId:vaultOwner,captured},projects)
  },[ownerId,inWorld,player,vaultOwner,captured,studioOwner,projects,error])
  return <dialog ref={ref} className="sonic-passport-dialog" aria-label="Sonic Passport" onCancel={event=>{event.preventDefault();onClose()}}>
    <header className="passport-header">
      <div><span>OFFBEAT / CREATOR IDENTITY</span><h1>Sonic Passport<span>.</span></h1></div>
      <button autoFocus type="button" className="passport-secondary" onClick={onClose}>CLOSE [ESC]</button>
    </header>
    {!passport?<div className="passport-loading">
      <p role="status">{error?'Your composition library could not be read. The original data has not been changed.':'Reading your current guest and local creative history…'}</p>
      {error&&<button type="button" className="passport-secondary" onClick={()=>bindOwner(ownerId)}>RETRY</button>}
    </div>:<div className="passport-body">
      <PassportShare key={ownerId} ownerId={ownerId} passport={passport}/>
      <div className="passport-details">
        <section className="passport-panel passport-identity">
          <span className="passport-kicker">{passport.headliner?'UNDERGROUND HEADLINER':'GENESIS CREATOR'}</span>
          <h2>{passport.alias}</h2>
          <p>{SONIC_ARCHETYPES[passport.dna.archetype].description}</p>
          <div className="passport-private-stats">
            <div><span>Level</span><strong>{passport.level}</strong></div>
            <div><span>XP</span><strong>{player?.xp}</strong></div>
            <div><span>Credits</span><strong>{player?.credits}</strong></div>
          </div>
          <div className="passport-private-stats">
            <div><span>Distinct mixes</span><strong>{passport.dna.distinctArrangements}</strong></div>
            <div><span>Avg BPM</span><strong>{passport.dna.averageBpm??'—'}</strong></div>
            <div><span>Avg swing</span><strong>{passport.dna.averageSwing===null?'—':passport.dna.averageSwing+'%'}</strong></div>
          </div>
          {passport.dna.groups&&<div className="passport-dna-values">
            <span>Rhythm <strong>{passport.dna.groups.rhythm}%</strong></span>
            <span>Melody <strong>{passport.dna.groups.melody}%</strong></span>
            <span>Atmosphere <strong>{passport.dna.groups.texture}%</strong></span>
          </div>}
          <p>Sounds altered: {passport.dna.alteredCount}/{passport.dna.capturedCount} · Rated sets: {passport.dna.ratedSets} · Best: {passport.bestLabel}</p>
        </section>
        <section className="passport-panel">
          <div className="passport-section-heading"><h3>Story achievements</h3><span>{passport.missionCount}/{passport.missionTotal}</span></div>
          <ul className="passport-achievements">
            {passport.missions.map(m=><li key={m.number} className={m.complete?'achieved':''}><span aria-hidden="true">{m.complete?'✓':'○'}</span><span>{m.name}</span><small>{m.complete?'Complete':'Pending'}</small></li>)}
          </ul>
        </section>
        <WavExportPanel ownerId={ownerId} projects={projects}/>
        <p className="passport-local-note">Your passport and audio exports are generated on this device. No account, upload or public profile is created.</p>
      </div>
    </div>}
  </dialog>
}
