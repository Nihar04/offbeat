import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { useStudioStore } from '../../stores/studioStore'
import { projectStorageKey } from '../../stores/studioProjects'

export interface GuestReplacement {
  ok:boolean
  warning:string
}

// The caller must obtain explicit confirmation. First commit the new guest
// at the menu; only then retire old owner-specific local data. A failure to
// retire it never exposes those projects to the new ID.
export function replaceSavedGuest(ownerId:string,alias:string):GuestReplacement {
  if(!usePlayerStore.getState().replaceWorld(ownerId,alias))return {ok:false,warning:''}
  const newId=usePlayerStore.getState().player!.id
  let warning=''
  try { localStorage.removeItem(projectStorageKey(ownerId)) }
  catch(error) { console.error('Could not remove previous compositions',error); warning='Some previous guest data could not be removed.' }
  useStudioStore.getState().bindOwner(null)
  try {useSoundStore.getState().bindPlayer(newId)}
  catch(error) { console.error('Could not initialize new vault storage',error);warning='Some previous guest data could not be removed.' }
  return {ok:true,warning:warning?warning+' Your new identity is saved and does not inherit it. You can continue with the new guest.':''}
}
