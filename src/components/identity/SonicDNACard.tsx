import { useEffect, useMemo } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { useStudioStore } from '../../stores/studioStore'
import { deriveSonicDNA, SONIC_ARCHETYPES } from '../../game/systems/sonicDNA'
import type { SonicGroup } from '../../game/systems/sonicDNA'
import { gradeForScore } from '../../game/systems/clubRating'
import '../../styles/identity.css'

const families:{id:SonicGroup;label:string}[]=[
  {id:'rhythm',label:'Rhythm'},{id:'melody',label:'Melody'},{id:'texture',label:'Atmosphere'},
]

export default function SonicDNACard(){
  const player=usePlayerStore(s=>s.player)
  const ownerId=player?.id??null
  const vaultOwner=useSoundStore(s=>s.ownerId)
  const captured=useSoundStore(s=>s.captured)
  const studioOwner=useStudioStore(s=>s.ownerId)
  const projects=useStudioStore(s=>s.projects)
  const error=useStudioStore(s=>s.error)
  const bindOwner=useStudioStore(s=>s.bindOwner)
  useEffect(()=>{if(ownerId)bindOwner(ownerId)},[ownerId,bindOwner])
  const profile=useMemo(()=>deriveSonicDNA(ownerId??'',{ownerId:vaultOwner,captured},
    studioOwner===ownerId&&!error?projects:[],player?.clubPerformance),[ownerId,vaultOwner,captured,studioOwner,projects,error,player?.clubPerformance])
  if(!player)return null
  const ready=studioOwner===ownerId&&vaultOwner===ownerId&&!error
  const identity=SONIC_ARCHETYPES[profile.archetype]
  return <section className="hud-card sonic-dna" aria-label="Sonic DNA">
    <div className="sonic-heading">
      <div className="hud-label">SONIC DNA</div>
      <span className="sonic-section-tag">CREATIVE SIGNATURE</span>
    </div>
    {!ready?<div className="sonic-dna-status">
      <p role="status">{error?'Saved compositions could not be read. Your existing data was not changed.':'Reading your local creative history…'}</p>
      {error&&<button type="button" className="identity-secondary" onClick={()=>bindOwner(ownerId)}>RETRY</button>}
    </div>:<>
      <h2>{identity.name}</h2>
      <p>{identity.description}</p>
      {profile.groups&&<>
        <div className="sonic-spectrum" aria-hidden="true">
          {families.map(({id})=><div key={id} className={'sonic-'+id} style={{flexBasis:profile.groups![id]+'%'}}/>)}
        </div>
        <div className="sonic-families">
          {families.map(({id,label})=><div key={id}><span><i className={'sonic-'+id}/>{label}</span><strong>{profile.groups![id]}%</strong></div>)}
        </div>
        <p className="sonic-caption">Average programmed-step share per distinct arrangement. Muted tracks and copies are excluded.</p>
      </>}
      <div className="sonic-evidence">
        <div><span>Arrangements</span><strong>{profile.distinctArrangements}</strong></div>
        <div><span>Avg tempo</span><strong>{profile.averageBpm===null?'—':profile.averageBpm+' BPM'}</strong></div>
        <div><span>Avg swing</span><strong>{profile.averageSwing===null?'—':profile.averageSwing+'%'}</strong></div>
        <div><span>Sounds found</span><strong>{profile.capturedCount}/{profile.soundTotal}</strong></div>
        <div><span>Sounds altered</span><strong>{profile.alteredCount}/{profile.capturedCount}</strong></div>
        <div><span>Rated sets</span><strong>{profile.ratedSets}</strong></div>
        <div className="sonic-performance"><span>Personal best</span><strong>{profile.bestScore===null?'Unrated':gradeForScore(profile.bestScore)+' · '+profile.bestScore+'/100'}</strong></div>
      </div>
      <p className="sonic-caption">Not a skill rating. Your signature evolves as you create, experiment and perform.</p>
    </>}
  </section>
}
