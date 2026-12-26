import { getSoundFragment } from '../game/entities/sounds'
import type { SampleOptions } from '../audio/sampleEngine'
import type { StudioTrack } from '../audio/studioTransport'
import { blankNotes, isMelodic, normalizeNote } from '../audio/studioMusic'

export interface ProjectTrack {
  soundId: string
  options: SampleOptions
  steps: boolean[]
  notes: number[]
  volume: number
  muted: boolean
  solo: boolean
}

export interface StudioDraft {
  bpm: number
  swing: number
  masterVolume: number
  tracks: ProjectTrack[]
}

export interface Composition {
  id: string
  ownerId: string
  name: string
  createdAt: string
  updatedAt: string
  draft: StudioDraft
}

export const MAX_PROJECTS = 50
export const MAX_PROJECT_NAME = 64
export const STORAGE_VERSION = 1
export const projectStorageKey = (ownerId: string) => 'offbeat-studio-v1:' + ownerId

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function numberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

export function validDraft(value: unknown): value is StudioDraft {
  if (!record(value) || !numberIn(value.bpm,60,180) || !numberIn(value.swing,0,60) ||
    !numberIn(value.masterVolume,0,1) || !Array.isArray(value.tracks) || value.tracks.length > 6) return false
  const ids = new Set<string>()
  for (const t of value.tracks) {
    if (!record(t) || typeof t.soundId !== 'string' || ids.has(t.soundId)) return false
    const sound = getSoundFragment(t.soundId)
    if (!sound) return false
    ids.add(t.soundId)
    if (!record(t.options) || !numberIn(t.options.pitch,-12,12) ||
      !numberIn(t.options.cutoff,200,18000) || !numberIn(t.options.duration,.5,2)) return false
    if (!Array.isArray(t.steps) || t.steps.length !== 16 || !t.steps.every(v => typeof v === 'boolean') ||
      !Array.isArray(t.notes) || t.notes.length !== 16 || !t.notes.every(n => numberIn(n,-12,12) && Number.isInteger(n) && (isMelodic(sound) || n === 0))) return false
    if (!numberIn(t.volume,0,1) || typeof t.muted !== 'boolean' || typeof t.solo !== 'boolean') return false
  }
  return true
}

export function cleanName(name: string) {
  return name.trim().slice(0, MAX_PROJECT_NAME)
}

export function snapshotDraft(tracks: StudioTrack[], bpm: number, swing: number, masterVolume: number): StudioDraft {
  return {
    bpm, swing, masterVolume,
    tracks: tracks.map(t => ({
      soundId: t.sound.id, options: { ...t.options }, steps: [...t.steps],
      notes: isMelodic(t.sound) ? Array.from({length:16}, (_,i)=>normalizeNote(t.notes?.[i])) : blankNotes(),
      volume: t.volume, muted: t.muted, solo: t.solo,
    })),
  }
}

export function restoreTracks(draft: StudioDraft): StudioTrack[] {
  if (!validDraft(draft)) throw new Error('Invalid composition data.')
  return draft.tracks.map(t => ({
    sound: getSoundFragment(t.soundId)!, options: { ...t.options },
    steps: [...t.steps], notes: [...t.notes], volume: t.volume, muted: t.muted, solo: t.solo,
  }))
}

export function cloneDraft(draft: StudioDraft): StudioDraft {
  return { ...draft, tracks: draft.tracks.map(t => ({ ...t, options:{ ...t.options }, steps:[...t.steps], notes:[...t.notes] })) }
}

export function ownsDraft(draft: StudioDraft, capturedIds: readonly string[]) {
  return validDraft(draft) && draft.tracks.every(t => capturedIds.includes(t.soundId))
}

export function hasPattern(draft: StudioDraft) {
  return draft.tracks.some(t => t.steps.some(Boolean))
}

function validProject(value: unknown, ownerId: string): value is Composition {
  return record(value) && value.ownerId === ownerId && typeof value.id === 'string' && value.id.length > 0 &&
    typeof value.name === 'string' && cleanName(value.name) === value.name && value.name.length > 0 &&
    typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.updatedAt === 'string' && Number.isFinite(Date.parse(value.updatedAt)) && validDraft(value.draft)
}

export function readProjects(storage: Pick<Storage,'getItem'>, ownerId: string): Composition[] {
  const raw = storage.getItem(projectStorageKey(ownerId))
  if (raw === null) return []
  const data: unknown = JSON.parse(raw)
  if (!record(data) || data.version !== STORAGE_VERSION || data.ownerId !== ownerId ||
    !Array.isArray(data.projects) || data.projects.length > MAX_PROJECTS ||
    !data.projects.every(p => validProject(p,ownerId)) ||
    new Set(data.projects.map(p => p.id)).size !== data.projects.length) {
    throw new Error('Saved compositions could not be read. Existing data was not overwritten.')
  }
  return data.projects
}

export function writeProjects(storage: Pick<Storage,'setItem'>, ownerId: string, projects: Composition[]) {
  if (projects.length > MAX_PROJECTS || !projects.every(p => validProject(p,ownerId)) ||
     new Set(projects.map(p=>p.id)).size !== projects.length) throw new Error('Invalid composition library.')
  storage.setItem(projectStorageKey(ownerId), JSON.stringify({version:STORAGE_VERSION,ownerId,projects}))
}
