import { NIGHT_MISSION_ID } from './nightMission'
import { RELAY_SIGNAL_IDS, relaySignal, isRelaySignalId } from './relayLayout'
import type { RelaySignalId } from './relayLayout'

export const RELAY_MISSION_ID='beyond-the-static'
export const RELAY_REWARD_XP=300
export const RELAY_REWARD_CR=250
export interface RelayProgress{entered:boolean;tuned:RelaySignalId[]}
export const newRelayProgress=():RelayProgress=>({entered:false,tuned:[]})
export function relayUnlocked(completed:readonly string[]){return completed.includes(NIGHT_MISSION_ID)}
export function validChannel(channel:number){return Number.isInteger(channel)&&channel>=1&&channel<=9}
export function relayStrength(id:RelaySignalId,channel:number){
  const signal=relaySignal(id)
  return signal&&validChannel(channel)?Math.max(0,100-Math.abs(signal.channel-channel)*20):0
}
export function tunedRelayCount(progress:RelayProgress){
  return RELAY_SIGNAL_IDS.filter(id=>progress.tuned.includes(id)).length
}
export function tuneRelayProgress(progress:RelayProgress,id:RelaySignalId,channel:number):RelayProgress{
  if(!progress.entered||!isRelaySignalId(id)||!validChannel(channel)||relayStrength(id,channel)!==100||progress.tuned.includes(id))return progress
  return {...progress,tuned:[...progress.tuned,id]}
}
export function correctRelaySequence(order:readonly string[]){
  return order.length===RELAY_SIGNAL_IDS.length&&RELAY_SIGNAL_IDS.every((id,index)=>order[index]===id)
}
export function canRestoreRelay(completed:readonly string[],progress:RelayProgress,order:readonly string[]){
  return relayUnlocked(completed)&&!completed.includes(RELAY_MISSION_ID)&&progress.entered&&tunedRelayCount(progress)===RELAY_SIGNAL_IDS.length&&correctRelaySequence(order)
}
export function relayStage(completed:readonly string[],progress:RelayProgress){
  return completed.includes(RELAY_MISSION_ID)?'complete':!relayUnlocked(completed)?'locked':!progress.entered?'enter':tunedRelayCount(progress)<RELAY_SIGNAL_IDS.length?'tune':'restore'
}
