import { STUDIO_MISSION_ID } from './studioMission'
import type { ClubPerformanceProfile } from './clubRating'

export const NIGHT_MISSION_ID='own-the-night'
export const NIGHT_REQUIRED_SCORE=70 // B or better
export const NIGHT_REWARD_XP=250
export const NIGHT_REWARD_CR=200

export interface NightMissionProgress {
  entered:boolean
  checkedIn:boolean
  completedScore:number|null
}
export type NightMilestone='entered'|'checkedIn'
export function newNightMission():NightMissionProgress{
  return {entered:false,checkedIn:false,completedScore:null}
}
export function nightUnlocked(completed:readonly string[]){
  return completed.includes(STUDIO_MISSION_ID)
}

// The 6D recorder updates the personal best only after a complete rated
// performance. That durable proof survives the bounded recent-history list.
export function qualifiedNightScore(profile:ClubPerformanceProfile|undefined|null):number|null{
  const score=profile?.bestScore
  return profile&&Number.isInteger(profile.completedSets)&&profile.completedSets>0&&typeof score==='number'&&
    Number.isInteger(score)&&score>=NIGHT_REQUIRED_SCORE&&score<=100?score:null
}
export function advanceNightMission(progress:NightMissionProgress,milestone:NightMilestone):NightMissionProgress{
  if(milestone!=='entered'&&milestone!=='checkedIn')return progress
  if(progress[milestone])return progress
  if(milestone==='checkedIn'&&!progress.entered)return progress
  return {...progress,[milestone]:true}
}
export function canClaimNightMission(completed:readonly string[],progress:NightMissionProgress,profile:ClubPerformanceProfile|undefined|null){
  return nightUnlocked(completed)&&!completed.includes(NIGHT_MISSION_ID)&&progress.entered&&progress.checkedIn&&qualifiedNightScore(profile)!==null
}
export function nightMissionStage(completed:readonly string[],progress:NightMissionProgress,profile:ClubPerformanceProfile|undefined|null){
  if(completed.includes(NIGHT_MISSION_ID))return 'complete'
  if(!nightUnlocked(completed))return 'locked'
  if(!progress.entered)return 'enter'
  if(!progress.checkedIn)return 'check-in'
  if(qualifiedNightScore(profile)===null)return 'perform'
  return 'claim'
}
