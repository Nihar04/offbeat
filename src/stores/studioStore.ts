import { create } from 'zustand'
import { usePlayerStore } from './playerStore'
import { useSoundStore } from './soundStore'
import {
  cleanName, cloneDraft, hasPattern, MAX_PROJECTS, MAX_PROJECT_NAME, ownsDraft,
  projectStorageKey, readProjects, writeProjects,
} from './studioProjects'
import type { Composition, StudioDraft } from './studioProjects'

interface StudioState {
  ownerId: string | null
  projects: Composition[]
  error: string
  bindOwner: (ownerId: string | null) => void
  saveProject: (ownerId: string, name: string, draft: StudioDraft, existingId?: string) => Composition
  duplicateProject: (ownerId: string, id: string) => Composition
  deleteProject: (ownerId: string, id: string) => void
  clearGuest: (ownerId: string) => void
}

function authorize(ownerId: string) {
  if (!ownerId || !usePlayerStore.getState().inWorld || usePlayerStore.getState().player?.id !== ownerId) throw new Error('No active guest. Enter Genesis first.')
}

function assertOwned(ownerId: string, draft: StudioDraft) {
  const vault = useSoundStore.getState()
  if (vault.ownerId !== ownerId || !ownsDraft(draft, vault.captured.map(s => s.soundId))) {
    throw new Error('This project contains sounds that are not in your SoundVault.')
  }
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Composition storage is unavailable.'
}

export const useStudioStore = create<StudioState>((set) => ({
  ownerId:null,
  projects:[],
  error:'',
  bindOwner: ownerId => {
    if (!ownerId) { set({ownerId:null,projects:[],error:''}); return }
    try {
      authorize(ownerId)
      set({ownerId,projects:readProjects(localStorage,ownerId),error:''})
    } catch (error) {
      set({ownerId,projects:[],error:message(error)})
    }
  },
  saveProject: (ownerId,name,draft,existingId) => {
    authorize(ownerId)
    const title = cleanName(name)
    if (!title) throw new Error('Enter a composition name.')
    assertOwned(ownerId,draft)
    if (!hasPattern(draft)) throw new Error('Activate at least one step before saving.')
    // Read before every mutation: do not silently overwrite corrupted storage.
    const previous = readProjects(localStorage,ownerId)
    const existing = existingId ? previous.find(p => p.id === existingId) : undefined
    if (existingId && !existing) throw new Error('The composition no longer exists. Save a new copy.')
    if (!existing && previous.length >= MAX_PROJECTS) throw new Error('Library full. Delete a composition first.')
    const now = new Date().toISOString()
    const project: Composition = {
      id:existing?.id ?? crypto.randomUUID(), ownerId, name:title,
      createdAt:existing?.createdAt ?? now, updatedAt:now, draft:cloneDraft(draft),
    }
    const next = existing ? previous.map(p => p.id === project.id ? project : p) : [project,...previous]
    writeProjects(localStorage,ownerId,next)
    set({ownerId,projects:next,error:''})
    return project
  },
  duplicateProject: (ownerId,id) => {
    authorize(ownerId)
    const previous = readProjects(localStorage,ownerId)
    const source = previous.find(p=>p.id===id)
    if (!source) throw new Error('Composition not found.')
    assertOwned(ownerId,source.draft)
    if (previous.length >= MAX_PROJECTS) throw new Error('Library full. Delete a composition first.')
    const now = new Date().toISOString()
    const suffix = ' (copy)'
    const project: Composition = { ...source,id:crypto.randomUUID(),name:source.name.slice(0,MAX_PROJECT_NAME-suffix.length)+suffix,createdAt:now,updatedAt:now,draft:cloneDraft(source.draft) }
    const next=[project,...previous]
    writeProjects(localStorage,ownerId,next)
    set({ownerId,projects:next,error:''})
    return project
  },
  deleteProject: (ownerId,id) => {
    authorize(ownerId)
    const previous = readProjects(localStorage,ownerId)
    if (!previous.some(p=>p.id===id)) throw new Error('Composition not found.')
    const next=previous.filter(p=>p.id!==id)
    writeProjects(localStorage,ownerId,next)
    set({ownerId,projects:next,error:''})
  },
  clearGuest: ownerId => {
    authorize(ownerId)
    localStorage.removeItem(projectStorageKey(ownerId))
    set({ownerId:null,projects:[],error:''})
  },
}))
