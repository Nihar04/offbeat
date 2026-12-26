import { audibleTrackCount } from './studioMission'
import { cloneDraft, ownsDraft, restoreTracks } from '../../stores/studioProjects'
import type { Composition } from '../../stores/studioProjects'

// Build an independent snapshot. This never writes to the project library or mission state.
export function prepareSoundcheck(project: Composition, ownerId: string, capturedIds: readonly string[]) {
  if (!ownerId || project.ownerId !== ownerId || !ownsDraft(project.draft,capturedIds)) {
    throw new Error('This composition contains sounds outside your current SoundVault.')
  }
  if (audibleTrackCount(project.draft)===0) {
    throw new Error('This saved mix is silent. Enable a track and master volume in The Crib, then save it again.')
  }
  const draft=cloneDraft(project.draft)
  return { bpm:draft.bpm, swing:draft.swing, volume:draft.masterVolume, tracks:restoreTracks(draft) }
}
