import { ClubRatingModel, emptyRatingProgress } from './clubRatingModel'
import type { RatingClock, RatingObservation, RatingProgress } from './clubRatingModel'
import type { PerformanceRecord, RatingResult } from './clubRating'
import { usePlayerStore } from '../../stores/playerStore'
import { STUDIO_MISSION_ID } from './studioMission'
import { worldInput } from './worldEvents'

export interface RatingView {
  status:'idle'|'running'|'aborted'|'complete'|'error'
  progress:RatingProgress
  result:RatingResult|null
  receipt:PerformanceRecord|null
  message:string
}
const idle=():RatingView=>({status:'idle',progress:emptyRatingProgress(),result:null,receipt:null,message:''})
let latest=idle()
let active:{ownerId:string;model:ClubRatingModel}|null=null
let lastPublish=-Infinity
const listeners=new Set<()=>void>()
function publish(next:RatingView){
  latest=next
  for(const listener of listeners)listener()
}
export function getRatingSnapshot(){return latest}
export function subscribeRating(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}
export function resetRating(){
  active=null;lastPublish=-Infinity;publish(idle())
}
export function isRatingActive(){return active!==null}
export function beginRating(ownerId:string,clock:RatingClock){
  const player=usePlayerStore.getState().player
  if(!player||player.id!==ownerId||!player.completedMissions.includes(STUDIO_MISSION_ID)||
    worldInput.area!=='club'||!worldInput.dialogueOpen||worldInput.transitioning)
    throw new Error('Rated sets require an unlocked Underground booth.')
  const model=new ClubRatingModel(crypto.randomUUID(),clock)
  active={ownerId,model};lastPublish=-Infinity
  publish({...idle(),status:'running'})
}
export function abortRating(message='Set ended before all 12 bars. No rewards earned.'){
  if(!active)return
  active.model.abort(message)
  const progress=active.model.progress()
  active=null
  publish({...idle(),status:'aborted',progress,message})
}
export function observeRating(clock:RatingClock,sample:RatingObservation){
  const session=active
  if(!session)return
  const player=usePlayerStore.getState().player
  if(!player||player.id!==session.ownerId||!player.completedMissions.includes(STUDIO_MISSION_ID)||
    worldInput.area!=='club'||!worldInput.dialogueOpen||worldInput.transitioning||
    (typeof document!=='undefined'&&document.hidden)){
    abortRating('Rated sets must remain active in the visible Underground booth.')
    return
  }
  const update=session.model.observe(clock,sample)
  if(update.kind==='aborted'){abortRating(update.reason);return}
  if(update.kind==='running'){
    if(clock.time-lastPublish>=.12||update.progress.bars!==latest.progress.bars){
      lastPublish=clock.time;publish({...idle(),status:'running',progress:update.progress})
    }
    return
  }
  // Clear active before any state write or notification: one attempt per run.
  active=null
  const progress=session.model.progress()
  try{
    const receipt=usePlayerStore.getState().recordClubPerformance(session.ownerId,update.result)
    if(!receipt)throw new Error('Performance was not saved.')
    publish({...idle(),status:'complete',progress,result:update.result,receipt,
      message:receipt.rewardXP||receipt.rewardCR?'Personal best reward earned.':'Result saved. Improve your grade for another reward.'})
  }catch(e){
    publish({...idle(),status:'error',progress,result:update.result,message:e instanceof Error?e.message:'Unable to save performance.'})
  }
}
