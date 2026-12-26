import { validDraft } from '../../stores/studioProjects'
import type { StudioDraft } from '../../stores/studioProjects'

export const STUDIO_MISSION_ID = 'make-your-frequency'
export const STUDIO_MISSION_PREREQUISITE = 'hunt-the-unheard'
export const STUDIO_REWARD_XP = 200
export const STUDIO_REWARD_CR = 150
export const REQUIRED_TRACKS = 3
export const REQUIRED_BARS = 4

export interface StudioMissionProgress {
  entered: boolean
  consoleOpened: boolean
  arranged: boolean
  verifiedDraftKey: string | null
}
export type StudioMilestone = 'entered' | 'consoleOpened' | 'arranged'

export function newStudioMission(): StudioMissionProgress {
  return {entered:false,consoleOpened:false,arranged:false,verifiedDraftKey:null}
}

export function missionUnlocked(completed: readonly string[]) {
  return completed.includes(STUDIO_MISSION_PREREQUISITE)
}

export function audibleTrackCount(draft: StudioDraft, globalMuted = false) {
  if (!validDraft(draft) || globalMuted || draft.masterVolume <= 0) return 0
  const solo = draft.tracks.some(t => t.solo)
  return draft.tracks.filter(t=>t.volume>0 && !t.muted && (!solo || t.solo) && t.steps.some(Boolean)).length
}

// Canonical signature of the verified draft, independent of name and save ID.
// Rounding only removes floating point noise from the percentage sliders.
export function qualifiedDraftKey(draft: StudioDraft, globalMuted = false): string | null {
  if (audibleTrackCount(draft,globalMuted)<REQUIRED_TRACKS) return null
  const round = (n:number)=>Math.round(n*1e6)/1e6
  const tracks = [...draft.tracks].sort((a,b)=>a.soundId.localeCompare(b.soundId))
  return JSON.stringify({
    bpm:round(draft.bpm),swing:round(draft.swing),masterVolume:round(draft.masterVolume),
    tracks:tracks.map(t=>({
      soundId:t.soundId,
      options:{pitch:round(t.options.pitch),cutoff:round(t.options.cutoff),duration:round(t.options.duration)},
      steps:t.steps,notes:t.notes,volume:round(t.volume),muted:t.muted,solo:t.solo,
    })),
  })
}

export function advanceStudioMission(progress: StudioMissionProgress, milestone: StudioMilestone): StudioMissionProgress {
  if(progress[milestone])return progress
  if(milestone==='consoleOpened'&&!progress.entered)return progress
  if(milestone==='arranged'&&!progress.consoleOpened)return progress
  return {...progress,[milestone]:true}
}

export function verifyStudioProgress(progress: StudioMissionProgress,draft:StudioDraft,bars:number) {
  if (!progress.entered || !progress.consoleOpened || !progress.arranged || !Number.isFinite(bars) || bars<REQUIRED_BARS) return progress
  const key=qualifiedDraftKey(draft)
  return key && key!==progress.verifiedDraftKey ? {...progress,verifiedDraftKey:key} : progress
}

export function matchesStudioProof(progress: StudioMissionProgress,draft:StudioDraft) {
  const key=qualifiedDraftKey(draft)
  return progress.entered && progress.consoleOpened && progress.arranged && key!==null && key===progress.verifiedDraftKey
}
