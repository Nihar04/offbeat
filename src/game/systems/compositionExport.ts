import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { readProjects, ownsDraft } from '../../stores/studioProjects'
import type { Composition } from '../../stores/studioProjects'
import { renderWav } from '../../audio/wavExport'
import type { WavBars, RenderedWav } from '../../audio/wavExport'

function readOwnedComposition(ownerId:string,projectId:string):Composition{
  const player=usePlayerStore.getState(),vault=useSoundStore.getState()
  if(!player.inWorld||player.player?.id!==ownerId||vault.ownerId!==ownerId)throw new Error('Resume the owning guest before exporting.')
  const project=readProjects(localStorage,ownerId).find(p=>p.id===projectId)
  if(!project)throw new Error('This saved composition no longer exists.')
  if(!ownsDraft(project.draft,vault.captured.map(item=>item.soundId)))throw new Error('The composition contains sounds not owned by this guest.')
  return project
}
export function compositionRevision(project:Composition){
  return JSON.stringify({name:project.name,updatedAt:project.updatedAt,draft:project.draft})
}
export interface WavReceipt extends RenderedWav{
  ownerId:string;projectId:string;name:string;revision:string
}
let rendering=false
export function verifyWavReceipt(receipt:WavReceipt){
  const project=readOwnedComposition(receipt.ownerId,receipt.projectId)
  if(compositionRevision(project)!==receipt.revision)throw new Error('The saved composition changed. Render the latest version.')
}

// Only one memory-bounded offline render at a time. Read and verify the saved
// revision at both boundaries; never export another guest or an unsaved draft.
export async function renderOwnedComposition(ownerId:string,projectId:string,bars:WavBars):Promise<WavReceipt>{
  if(rendering)throw new Error('Another WAV is still rendering. Wait a moment and try again.')
  const project=readOwnedComposition(ownerId,projectId)
  rendering=true
  try{
    const rendered=await renderWav(project.draft,bars)
    const receipt={...rendered,ownerId,projectId,name:project.name,revision:compositionRevision(project)}
    verifyWavReceipt(receipt)
    return receipt
  }finally{rendering=false}
}
