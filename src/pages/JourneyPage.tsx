import { useState } from 'react'
import { ArrowLeft,AudioLines } from 'lucide-react'
import { currentCheckpoint } from '../online/localCheckpoint'
import type { Checkpoint } from '../online/checkpoint'
import { deriveJourney } from '../game/systems/journey'
import JourneyBoard,{FieldControls} from '../components/journey/JourneyBoard'
import '../styles/social.css'
import '../styles/journey.css'
type ReadResult={checkpoint:Checkpoint|null;error:string}
function read():ReadResult{
  try{return {checkpoint:currentCheckpoint(),error:''}}
  catch(e){return {checkpoint:null,error:e instanceof Error?e.message:'Local save unavailable.'}}
}
export default function JourneyPage(){
  const [result,setResult]=useState<ReadResult>(read)
  const c=result.checkpoint
  return <main className="social-page journey-page">
    <header className="social-nav"><a className="social-brand" href={window.location.pathname}><AudioLines size={26}/> OFFBEAT<span>.</span></a><div className="social-nav-actions"><a className="social-button" href={window.location.pathname+"?lab=1"}>Creative Lab</a><a className="social-button" href={window.location.pathname}><ArrowLeft size={16}/> Back to game</a></div></header>
    <section className="social-shell">
      <header className="social-heading"><div><h1>Your journey<span>.</span></h1><p>Review your local progress, learn the controls and find your next story objective.</p></div><button className="social-button" onClick={()=>setResult(read())}>Refresh local progress</button></header>
      {result.error?<section className="social-panel"><h2>Local progress unavailable</h2><p className="social-error" role="alert">{result.error}</p><p>Your existing save has not been changed. Return to the game, then Save &amp; Exit before reviewing your journey.</p></section>:c?<JourneyBoard player={c.player} vault={{ownerId:c.player.id,captured:c.captured}} projects={c.projects} progress={deriveJourney(c.player,{ownerId:c.player.id,captured:c.captured})}/>:<><section className="social-panel"><h2>Start your story</h2><p>Create a local guest on the main menu. Your first objective will be to activate the Frequency Core in Genesis.</p><a className="social-button social-primary" href={window.location.pathname}>Open main menu</a></section><FieldControls/></>}
      <small className="social-subtle">This dashboard reads local evidence only. It does not upload your identity, alter your saved compositions or award progress.</small>
    </section><footer className="social-footer">OFFBEAT / 1.0.0-beta.1</footer>
  </main>
}
