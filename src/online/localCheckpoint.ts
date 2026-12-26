import { usePlayerStore } from '../stores/playerStore'
import { checkpointEntries,checkpointString,readLocalCheckpoint,RECOVERY_KEY } from './checkpoint'
import type { Checkpoint } from './checkpoint'
import { commitRestore } from './restoreJournal'

export function currentCheckpoint(){
  const {player,inWorld}=usePlayerStore.getState()
  if(inWorld)throw Error('Save & Exit to the main menu first.')
  return readLocalCheckpoint(localStorage,player)
}
export function installCheckpoint(next:Checkpoint,expected:string|null){
  const previous=currentCheckpoint()
  if((previous?checkpointString(previous):null)!==expected)throw Error('Local checkpoint changed. Review the current save first.')
  const entries=checkpointEntries(next)
  // Retain an explicit recovery copy when replacing any existing guest.
  if(previous)entries.unshift([RECOVERY_KEY,checkpointString(previous)])
  commitRestore(localStorage,entries)
  // Caller must reload immediately; never resume on stale in-memory stores.
}
