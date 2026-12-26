import { useEffect,useRef } from 'react'
import type { ReactNode } from 'react'
import { sampleEngine } from '../../audio/sampleEngine'
import { usePlayerStore } from '../../stores/playerStore'
import { worldInput } from '../../game/systems/worldEvents'
import { relayUnlocked } from '../../game/systems/relayMission'
import '../../styles/relay.css'

export function relayStationAuthorized(ownerId:string){
  const s=usePlayerStore.getState()
  const player=s.player
  return s.inWorld&&!!player&&player.id===ownerId&&relayUnlocked(player.completedMissions)&&!!player.relayMission?.entered&&worldInput.area==='relay'&&worldInput.dialogueOpen&&!worldInput.transitioning
}
export default function RelayDialog({title,kicker,onClose,children}:{title:string;kicker:string;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current
    if(dialog&&!dialog.open)dialog.showModal()
    return()=>{sampleEngine.stopAll();if(dialog?.open)dialog.close()}
  },[])
  return <dialog ref={ref} className="relay-dialog" aria-label={title} onCancel={event=>{event.preventDefault();onClose()}}>
    <header className="relay-dialog-header"><div><span>{kicker}</span><h1>{title}<b>.</b></h1></div><button autoFocus type="button" className="relay-secondary" onClick={onClose}>CLOSE [ESC]</button></header>
    <div className="relay-dialog-body">{children}</div>
  </dialog>
}
