import { prepareSoundcheck } from './clubSoundcheck'
import type { Composition } from '../../stores/studioProjects'
import type { DeckPlan } from '../../audio/clubTransport'

export function prepareDeck(project:Composition,ownerId:string,capturedIds:readonly string[]):DeckPlan {
  return {id:project.id,name:project.name,...prepareSoundcheck(project,ownerId,capturedIds)}
}
