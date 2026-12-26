import type { SupabaseClient } from '@supabase/supabase-js'
import type { StudioDraft } from '../stores/studioProjects'
import { verifyAccount } from './cloudCheckpoint'
import { validArtistId } from './socialModel'
import { cleanRelease,parsePublic,parseOwn,parseOwnList,parseDirectory,parseFavorites } from './releaseModel'
import type { OwnRelease,ReleaseMode,ReleaseCursor } from './releaseModel'
function failure(e:{code?:string;message?:string}){
  if(e.code==='40001')return Error('Release changed on another device. Refresh before retrying.')
  if(e.code==='PGRST202'||e.code==='42883')return Error('Release setup missing. Run offbeat-releases.sql in your OFFBEAT project.')
  return Error(e.message||'Release request failed.')
}
export async function getRelease(c:SupabaseClient,id:string){
  if(!validArtistId(id))return null
  const {data,error}=await c.rpc('offbeat_release_find',{p_release:id})
  if(error)throw failure(error)
  if(data===null)return null
  const r=parsePublic(data);if(r.release_id.toLowerCase()!==id.toLowerCase())throw Error('Wrong release response.')
  return r
}
export async function listReleases(c:SupabaseClient,mode:ReleaseMode,owner:string|null,artist:string|null,cursor:ReleaseCursor|null){
  if(!['discover','following','favorites'].includes(mode)||artist!==null&&!validArtistId(artist)||cursor&&(!validArtistId(cursor.id)||!Number.isFinite(Date.parse(cursor.time))))throw Error('Invalid release filter.')
  if(mode!=='discover'){if(!owner)throw Error('Connect your account first.');await verifyAccount(c,owner)}
  const {data,error}=await c.rpc('offbeat_release_directory',{p_mode:mode,p_owner:mode==='discover'?null:owner,p_artist:artist,p_before_time:cursor?.time??null,p_before_id:cursor?.id??null})
  if(error)throw failure(error)
  const result=parseDirectory(data)
  if(artist&&result.rows.some(r=>r.artist_id.toLowerCase()!==artist.toLowerCase()))throw Error('Unexpected artist in results.')
  return result
}
export async function listOwnReleases(c:SupabaseClient,owner:string){
  await verifyAccount(c,owner);const {data,error}=await c.rpc('offbeat_release_mine',{p_owner:owner})
  if(error)throw failure(error);return parseOwnList(data)
}
export async function saveRelease(c:SupabaseClient,owner:string,artistId:string,current:OwnRelease|null,title:string,description:string,arrangement:StudioDraft,publish:boolean){
  const d=cleanRelease(title,description,arrangement);await verifyAccount(c,owner)
  const {data,error}=await c.rpc('offbeat_release_save',{p_owner:owner,p_release:current?.release_id??null,p_revision:current?.revision??null,p_title:d.title,p_description:d.description,p_arrangement:d.arrangement,p_publish:publish})
  if(error)throw failure(error)
  const r=parseOwn(data)
  if(r.artist_id!==artistId||r.title!==d.title||r.description!==d.description||r.published!==publish||JSON.stringify(r.arrangement)!==JSON.stringify(d.arrangement)||
    (current?r.release_id!==current.release_id||r.revision!==current.revision+1:r.revision!==1))throw Error('Saved release response could not be verified. Refresh before retrying.')
  return r
}
export async function removeRelease(c:SupabaseClient,owner:string,current:OwnRelease,erase:boolean){
  await verifyAccount(c,owner);const {data,error}=await c.rpc('offbeat_release_remove',{p_owner:owner,p_release:current.release_id,p_revision:current.revision,p_delete:erase})
  if(error)throw failure(error)
  if(erase){if(data!==null)throw Error('Unexpected delete response.');return null}
  const r=parseOwn(data);if(r.artist_id!==current.artist_id||r.release_id!==current.release_id||r.revision!==current.revision+1||r.published)throw Error('Release visibility update could not be verified.')
  return r
}
export async function getFavorites(c:SupabaseClient,owner:string){
  await verifyAccount(c,owner);const {data,error}=await c.rpc('offbeat_release_favorites_list',{p_owner:owner})
  if(error)throw failure(error);return parseFavorites(data)
}
export async function setFavorite(c:SupabaseClient,owner:string,id:string,save:boolean){
  if(!validArtistId(id))throw Error('Invalid release.')
  await verifyAccount(c,owner);const {data,error}=await c.rpc('offbeat_release_favorite',{p_owner:owner,p_release:id,p_save:save})
  if(error)throw failure(error);if(data!==save)throw Error('Favorite update could not be verified.');return save
}
export async function pruneFavorites(c:SupabaseClient,owner:string){
  await verifyAccount(c,owner);const {data,error}=await c.rpc('offbeat_release_prune_favorites',{p_owner:owner})
  if(error)throw failure(error);return parseFavorites(data)
}
