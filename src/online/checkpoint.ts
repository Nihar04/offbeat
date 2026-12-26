import type { Player } from '../stores/playerStore'
import { getSoundFragment } from '../game/entities/sounds'
import type { SampleOptions } from '../audio/sampleEngine'
import { validDraft, ownsDraft, readProjects, writeProjects, projectStorageKey } from '../stores/studioProjects'
import type { Composition } from '../stores/studioProjects'
import { validRatingResult, scoreRating, MAX_RECENT_PERFORMANCES } from '../game/systems/clubRating'
import type { RatingResult } from '../game/systems/clubRating'
import { RELAY_SIGNAL_IDS } from '../game/systems/relayLayout'

export const PLAYER_KEY='offbeat-player-v1'
export const VAULT_KEY='offbeat-soundvault-v1'
export const RECOVERY_KEY='offbeat-pre-restore-v1'
export const CHECKPOINT_LIMIT=512*1024
export const PLAYER_VERSION=7
export interface CapturedCheckpointSound {soundId:string;capturedAt:string;options:SampleOptions}
export interface Checkpoint {
  format:'offbeat-checkpoint';schema:1;playerVersion:7;
  player:Player;captured:CapturedCheckpointSound[];projects:Composition[]
}
export type ReadStorage=Pick<Storage,'getItem'>
export type WriteStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>Object.prototype.hasOwnProperty.call(v,k))
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max
export const guestId=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max
const range=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const bool=(v:unknown):v is boolean=>typeof v==='boolean'
const date=(v:unknown)=>text(v,64)&&Number.isFinite(Date.parse(v))
const strings=(v:unknown,max=128):v is string[]=>Array.isArray(v)&&v.length<=max&&v.every(x=>text(x,128))&&new Set(v).size===v.length
function options(v:unknown):v is SampleOptions{
  return obj(v)&&keys(v,['pitch','cutoff','duration'])&&range(v.pitch,-12,12)&&range(v.cutoff,200,18000)&&range(v.duration,.5,2)
}
function playerValid(v:unknown):v is Player{
  if(!obj(v)||!keys(v,['id','alias','level','xp','credits','createdAt','completedMissions','metCitizens','discoveredLocations','studioMission','clubPerformance','nightMission','relayMission'])||
    !guestId(v.id)||!text(v.alias,20)||v.alias.trim()!==v.alias||!integer(v.xp,0,Number.MAX_SAFE_INTEGER)||!integer(v.credits,0,Number.MAX_SAFE_INTEGER)||v.level!==Math.floor(v.xp/100)+1||
    !date(v.createdAt)||!strings(v.completedMissions)||!strings(v.metCitizens)||!strings(v.discoveredLocations))return false
  const s=v.studioMission,n=v.nightMission,r=v.relayMission,c=v.clubPerformance
  if(!obj(s)||!keys(s,['entered','consoleOpened','arranged','verifiedDraftKey'])||!bool(s.entered)||!bool(s.consoleOpened)||!bool(s.arranged)||
    !(s.verifiedDraftKey===null||text(s.verifiedDraftKey,24000)))return false
  if(!obj(n)||!keys(n,['entered','checkedIn','completedScore'])||!bool(n.entered)||!bool(n.checkedIn)||!(n.completedScore===null||integer(n.completedScore,70,100)))return false
  if(!obj(r)||!keys(r,['entered','tuned'])||!bool(r.entered)||!strings(r.tuned,3)||!r.tuned.every(id=>RELAY_SIGNAL_IDS.some(valid=>valid===id)))return false
  if(!obj(c)||!keys(c,['bestScore','completedSets','recent'])||!(c.bestScore===null||integer(c.bestScore,0,100))||
    !integer(c.completedSets,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(c.recent)||c.recent.length>MAX_RECENT_PERFORMANCES||c.recent.length>c.completedSets)return false
  const ids=new Set<string>()
  for(const p of c.recent){
    if(!obj(p)||!keys(p,['id','bars','duration','continuity','engagement','distinctMixes','finishedAt','score','grade','pointsContinuity','pointsEngagement','pointsVariety','rewardXP','rewardCR'])||
      !validRatingResult(p as unknown as RatingResult)||!text(p.id,100)||ids.has(p.id)||!date(p.finishedAt)||
      !integer(p.score,0,100)||!integer(p.rewardXP,0,160)||!integer(p.rewardCR,0,120)||typeof c.bestScore!=='number'||p.score>c.bestScore)return false
    const score=scoreRating(p as unknown as RatingResult)
    if(score.score!==p.score||score.grade!==p.grade||score.continuity!==p.pointsContinuity||score.engagement!==p.pointsEngagement||score.variety!==p.pointsVariety)return false
    ids.add(p.id)
  }
  return true
}
function capturedValid(v:unknown):v is CapturedCheckpointSound[]{
  if(!Array.isArray(v)||v.length>6)return false
  const ids=new Set<string>()
  for(const s of v){
    if(!obj(s)||!keys(s,['soundId','capturedAt','options'])||!text(s.soundId,128)||!getSoundFragment(s.soundId)||ids.has(s.soundId)||!date(s.capturedAt)||!options(s.options))return false
    ids.add(s.soundId)
  }
  return true
}
function projectsValid(v:unknown,id:string,captured:CapturedCheckpointSound[]):v is Composition[]{
  if(!Array.isArray(v)||v.length>50)return false
  // Reuse the existing library's strict ownership and full draft validation,
  // then reject unexpected fields so the backup never carries arbitrary data.
  for(const p of v){
    if(!obj(p)||!keys(p,['id','ownerId','name','createdAt','updatedAt','draft'])||!validDraft(p.draft)||!text(p.id,128)||
      !keys(p.draft as unknown as Record<string,unknown>,['bpm','swing','masterVolume','tracks'])||
      !p.draft.tracks.every(t=>keys(t as unknown as Record<string,unknown>,['soundId','options','steps','notes','volume','muted','solo'])&&options(t.options))||
      !ownsDraft(p.draft,captured.map(s=>s.soundId)))return false
  }
  try{writeProjects({setItem(){}},id,v as Composition[]);return true}catch{return false}
}
export function checkpointValid(v:unknown):v is Checkpoint{
  if(!obj(v)||!keys(v,['format','schema','playerVersion','player','captured','projects'])||v.format!=='offbeat-checkpoint'||v.schema!==1||v.playerVersion!==PLAYER_VERSION||
    !playerValid(v.player)||!capturedValid(v.captured)||!projectsValid(v.projects,v.player.id,v.captured))return false
  try{return new TextEncoder().encode(JSON.stringify(v)).length<=CHECKPOINT_LIMIT}catch{return false}
}
export function parseCheckpoint(raw:string):Checkpoint{
  if(new TextEncoder().encode(raw).length>CHECKPOINT_LIMIT)throw Error('Checkpoint is too large.')
  const data:unknown=JSON.parse(raw)
  if(!checkpointValid(data))throw Error('Checkpoint is invalid, owned by another guest, or from an unsupported version.')
  return data
}
export function checkpointString(c:Checkpoint):string{
  if(!checkpointValid(c))throw Error('Checkpoint failed validation.')
  return JSON.stringify(c)
}
export function readLocalCheckpoint(storage:ReadStorage,expectedPlayer:Player|null):Checkpoint|null{
  const raw=storage.getItem(PLAYER_KEY)
  const packet:unknown=raw===null?null:JSON.parse(raw)
  if(packet===null){if(expectedPlayer!==null||raw!==null)throw Error('Local player save is missing or unreadable.');return null}
  if(!obj(packet)||packet.version!==PLAYER_VERSION||!obj(packet.state)||packet.state.inWorld!==false||
    JSON.stringify(packet.state.player)!==JSON.stringify(expectedPlayer))throw Error('Local save changed or is not at the menu. Close other OFFBEAT tabs and reopen.')
  const player=packet.state.player
  if(player===null)return null
  if(!playerValid(player))throw Error('Local player data could not be validated.')
  const vaultRaw=storage.getItem(VAULT_KEY)
  let captured:CapturedCheckpointSound[]=[]
  if(vaultRaw!==null){
    const vault:unknown=JSON.parse(vaultRaw)
    if(!obj(vault)||vault.version!==1||!obj(vault.state)||!capturedValid(vault.state.captured))throw Error('Local SoundVault could not be validated.')
    if(vault.state.ownerId===player.id)captured=vault.state.captured
    else if(vault.state.captured.length!==0)throw Error('Local SoundVault belongs to another guest.')
  }
  const projects=readProjects(storage,player.id)
  return parseCheckpoint(JSON.stringify({format:'offbeat-checkpoint',schema:1,playerVersion:PLAYER_VERSION,player,captured,projects}))
}
export function checkpointEntries(c:Checkpoint):[string,string][]{
  if(!checkpointValid(c))throw Error('Checkpoint failed validation.')
  let projects=''
  writeProjects({setItem:(_key,value)=>{projects=value}},c.player.id,c.projects)
  return [
    [projectStorageKey(c.player.id),projects],
    [VAULT_KEY,JSON.stringify({state:{ownerId:c.player.id,captured:c.captured},version:1})],
    [PLAYER_KEY,JSON.stringify({state:{player:c.player,inWorld:false},version:PLAYER_VERSION})],
  ]
}
