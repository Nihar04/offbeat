import { useEffect,useRef,useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { readProjects } from '../../stores/studioProjects'
import type { Composition } from '../../stores/studioProjects'
import { deriveJourney } from '../../game/systems/journey'
import JourneyBoard from './JourneyBoard'
import '../../styles/journey.css'
type Library={projects:Composition[]|null;error:string}
function load(ownerId:string):Library{
  try{return {projects:readProjects(localStorage,ownerId),error:''}}
  catch(e){return {projects:null,error:e instanceof Error?e.message:'Composition library unavailable.'}}
}
export default function JourneyGuide({ownerId,onClose}:{ownerId:string;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const player=usePlayerStore(s=>s.player),inWorld=usePlayerStore(s=>s.inWorld)
  const vaultOwner=useSoundStore(s=>s.ownerId),captured=useSoundStore(s=>s.captured)
  const active=!!player&&player.id===ownerId&&inWorld
  const [library,setLibrary]=useState<Library>(()=>active?load(ownerId):{projects:null,error:''})
  useEffect(()=>{
    const dialog=ref.current
    if(dialog&&!dialog.open)dialog.showModal()
    return()=>{if(dialog?.open)dialog.close()}
  },[])
  const vault={ownerId:vaultOwner,captured}
  return <dialog className="journey-dialog" aria-label="Journey guide" ref={ref} onCancel={e=>{e.preventDefault();onClose()}}>
    <header className="journey-dialog-header"><div><span className="journey-kicker">OFFBEAT / PLAYER JOURNEY</span><h1>Your journey<span>.</span></h1></div><button className="journey-button" type="button" autoFocus onClick={onClose}>CLOSE [ESC]</button></header>
    {!active||!player?<p className="journey-warning" role="status">No active local guest. Close the guide and return to the menu.</p>:<>
      {library.error&&<button className="journey-button" type="button" onClick={()=>setLibrary(load(ownerId))}>Retry library read</button>}
      <JourneyBoard player={player} vault={vault} projects={library.projects} progress={deriveJourney(player,vault)} projectError={library.error}/>
    </>}
  </dialog>
}
