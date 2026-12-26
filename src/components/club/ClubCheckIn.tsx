import { useEffect, useRef, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { canClaimNightMission, newNightMission, nightMissionStage, NIGHT_MISSION_ID, NIGHT_REQUIRED_SCORE, NIGHT_REWARD_XP, NIGHT_REWARD_CR } from '../../game/systems/nightMission'
import { worldInput } from '../../game/systems/worldEvents'
import NightMissionCard from './NightMissionCard'
import '../../styles/club.css'

interface Props { ownerId:string; onClose:()=>void }
const empty=newNightMission()
export default function ClubCheckIn({ownerId,onClose}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const busy=useRef(false)
  const [error,setError]=useState('')
  const player=usePlayerStore(s=>s.player)
  const progress=player?.nightMission??empty
  const completed=player?.completedMissions??[]
  const stage=nightMissionStage(completed,progress,player?.clubPerformance)
  const authorized=player?.id===ownerId&&worldInput.area==='club'&&worldInput.dialogueOpen&&!worldInput.transitioning
  const canClaim=authorized&&canClaimNightMission(completed,progress,player?.clubPerformance)

  useEffect(()=>{
    const element=dialog.current
    if(element&&!element.open)element.showModal()
    return ()=>{if(element?.open)element.close()}
  },[])

  function submit(kind:'check-in'|'claim'){
    if(busy.current)return
    const store=usePlayerStore.getState()
    if(store.player?.id!==ownerId||worldInput.area!=='club'||worldInput.transitioning||!worldInput.dialogueOpen){
      setError('The venue check-in is unavailable. Return to The Underground.')
      return
    }
    setError('');busy.current=true
    try{
      if(kind==='check-in'){
        if(!store.recordNightMilestone(ownerId,'checkedIn'))setError('Enter the venue and unlock Mission 005 before checking in.')
      }else if(!store.completeNightMission(ownerId)&&!usePlayerStore.getState().player?.completedMissions.includes(NIGHT_MISSION_ID)){
        setError(`Complete check-in and earn a rated score of ${NIGHT_REQUIRED_SCORE} or higher first.`)
      }
    }catch(e){setError(e instanceof Error?e.message:'Unable to save mission progress. Try again.')}
    finally{busy.current=false}
  }
  return <dialog ref={dialog} className="club-soundcheck club-check-in" aria-label="Underground venue check-in" onCancel={e=>{e.preventDefault();onClose()}}>
    <header className="club-booth-header">
      <div><span>THE UNDERGROUND / VENUE HOST</span><h1>Check-in<span>.</span></h1></div>
      <button autoFocus type="button" onClick={onClose}>CLOSE [ESC]</button>
    </header>
    <div className="club-booth-body">
      <div className="club-host-message">
        <span>HOST TRANSMISSION</span>
        <p>{stage==='complete'?'You made the city move. Your place behind the decks is official. The Underground will always welcome you back.'
          :stage==='claim'?'Your rated performance is on record. You’ve earned your place on the lineup. Confirm your reward.'
          :stage==='perform'?'The room is waiting for your sound. Take the decks, complete an audible rated set and bring back a B or better.'
          :stage==='check-in'?'Your work at The Crib brought you here. Ready to make your mark on the dance floor? Check in for your first headlining set.'
          :'Complete Make Your Frequency and enter The Underground to join the lineup.'}</p>
      </div>
      <NightMissionCard embedded />
      {stage==='check-in'&&<button className="night-primary" type="button" disabled={!authorized} onClick={()=>submit('check-in')}>CHECK IN</button>}
      {stage==='perform'&&<p>Walk north to the DJ booth and choose START RATED SET. Return here once your best score reaches {NIGHT_REQUIRED_SCORE}/100.</p>}
      {stage==='claim'&&<button className="night-primary" type="button" disabled={!canClaim} onClick={()=>submit('claim')}>CLAIM +{NIGHT_REWARD_XP} XP / +{NIGHT_REWARD_CR} CR</button>}
      {stage==='complete'&&<div className="night-completion" role="status">
        <strong>YOU OWN THE NIGHT.</strong>
        <span>Mission 005 complete. Headliner status unlocked.</span>
      </div>}
      {error&&<p className="club-error" role="alert">{error}</p>}
    </div>
  </dialog>
}
