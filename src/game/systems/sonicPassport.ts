import type { Player } from '../../stores/playerStore'
import type { Composition } from '../../stores/studioProjects'
import { validDraft } from '../../stores/studioProjects'
import { deriveSonicDNA } from './sonicDNA'
import type { SonicDNAProfile } from './sonicDNA'
import { NIGHT_MISSION_ID } from './nightMission'
import { STUDIO_MISSION_ID } from './studioMission'
import { RELAY_MISSION_ID } from './relayMission'
import { gradeForScore } from './clubRating'

export const STORY_MISSIONS=[
  {id:'first-frequency',number:'001',name:'The First Frequency'},
  {id:'voices-of-genesis',number:'002',name:'Voices of Genesis'},
  {id:'hunt-the-unheard',number:'003',name:'Hunt the Unheard'},
  {id:STUDIO_MISSION_ID,number:'004',name:'Make Your Frequency'},
  {id:NIGHT_MISSION_ID,number:'005',name:'Own the Night'},
  {id:RELAY_MISSION_ID,number:'006',name:'Beyond the Static'},
] as const

export interface PassportSnapshot{
  alias:string;level:number;headliner:boolean;missionCount:number;missionTotal:number;
  savedCompositions:number;dna:SonicDNAProfile;
  bestLabel:string;missions:readonly {number:string;name:string;complete:boolean}[]
}
type VaultEvidence=Parameters<typeof deriveSonicDNA>[1]

// The public-card snapshot does not contain guest IDs, XP/credits, project
// names, private storage keys, timestamps or audio. It is rebuilt from evidence.
export function createPassport(player:Player,vault:VaultEvidence,projects:readonly Composition[]):PassportSnapshot{
  if(vault.ownerId!==player.id)throw new Error('SoundVault is not ready for this guest.')
  const owned=projects.filter(p=>p.ownerId===player.id&&validDraft(p.draft))
  const missions=STORY_MISSIONS.map(m=>({number:m.number,name:m.name,complete:player.completedMissions.includes(m.id)}))
  const dna=deriveSonicDNA(player.id,vault,owned,player.clubPerformance)
  return {alias:player.alias,level:player.level,headliner:player.completedMissions.includes(NIGHT_MISSION_ID),
    missionCount:missions.filter(m=>m.complete).length,missionTotal:missions.length,
    savedCompositions:owned.length,dna,bestLabel:dna.bestScore===null?'Unrated':gradeForScore(dna.bestScore)+' · '+dna.bestScore+'/100',missions}
}
