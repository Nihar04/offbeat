import type { SupabaseClient } from '@supabase/supabase-js'
import { verifyAccount } from './cloudCheckpoint'
import { cleanedDraft,parseArtist,parseOwnArtist,parseDirectory,parseFollowing,validArtistId,validStyle,validHandle,toDraft } from './socialModel'
import type { ArtistDraft,ArtistFilters,OwnArtist } from './socialModel'
function failure(error:{code?:string;message?:string}){
  if(error.code==='23505')return Error('That handle is already reserved. Try another handle.')
  if(error.code==='40001')return Error('Profile changed on another device. Refresh your profile before retrying.')
  if(error.code==='PGRST202'||error.code==='42883')return Error('Social database setup is missing. Run offbeat-social.sql in your OFFBEAT project.')
  return Error(error.message||'Social request failed. Try again.')
}
export async function getArtist(client:SupabaseClient,id:string){
  if(!validArtistId(id))return null
  const {data,error}=await client.rpc('offbeat_artist_find',{p_artist:id})
  if(error)throw failure(error)
  if(data===null)return null
  const artist=parseArtist(data)
  if(artist.artist_id.toLowerCase()!==id.toLowerCase())throw Error('Artist response did not match the requested link.')
  return artist
}
export async function getArtists(client:SupabaseClient,filters:ArtistFilters,after:string|null,owner:string|null){
  if(!/^[a-z0-9_]{0,20}$/.test(filters.prefix)||filters.style!==null&&!validStyle(filters.style)||after!==null&&!validHandle(after))throw Error('Invalid directory search.')
  if(filters.following){if(!owner)throw Error('Connect your account first.');await verifyAccount(client,owner)}
  const {data,error}=await client.rpc('offbeat_artist_directory',{p_prefix:filters.prefix,p_style:filters.style,p_after:after,p_following:filters.following,p_owner:filters.following?owner:null})
  if(error)throw failure(error)
  const page=parseDirectory(data)
  if(page.rows.some(p=>!p.handle.startsWith(filters.prefix)||(filters.style!==null&&p.style!==filters.style)))throw Error('Artist results did not match the search.')
  return page
}
export async function getMyArtist(client:SupabaseClient,owner:string){
  await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_mine',{p_owner:owner})
  if(error)throw failure(error)
  return data===null?null:parseOwnArtist(data)
}
export async function saveArtist(client:SupabaseClient,owner:string,draft:ArtistDraft,current:OwnArtist|null,publish:boolean){
  const d=cleanedDraft(draft);await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_save',{p_owner:owner,p_expected_artist:current?.artist_id??null,p_expected_revision:current?.revision??null,
    p_handle:d.handle,p_name:d.display_name,p_bio:d.bio,p_style:d.style,p_archetype:d.dna_archetype,p_rhythm:d.dna_rhythm,p_melody:d.dna_melody,p_texture:d.dna_texture,p_publish:publish})
  if(error)throw failure(error)
  const saved=parseOwnArtist(data)
  if(saved.published!==publish||JSON.stringify(toDraft(saved))!==JSON.stringify(d)||
    (current?(saved.artist_id!==current.artist_id||saved.revision!==current.revision+1):saved.revision!==1))throw Error('Saved artist response could not be verified. Refresh before retrying.')
  return saved
}
export async function removeArtist(client:SupabaseClient,owner:string,current:OwnArtist,erase:boolean){
  await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_remove',{p_owner:owner,p_artist:current.artist_id,p_revision:current.revision,p_delete:erase})
  if(error)throw failure(error)
  if(erase){if(data!==null)throw Error('Unexpected delete response.');return null}
  const hidden=parseOwnArtist(data)
  if(hidden.published||hidden.artist_id!==current.artist_id||hidden.revision!==current.revision+1)throw Error('Profile visibility could not be verified. Refresh before retrying.')
  return hidden
}
export async function getFollowing(client:SupabaseClient,owner:string){
  await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_following',{p_owner:owner})
  if(error)throw failure(error)
  return parseFollowing(data)
}
export async function changeFollowing(client:SupabaseClient,owner:string,id:string,follow:boolean){
  if(!validArtistId(id))throw Error('Invalid artist.')
  await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_follow',{p_owner:owner,p_artist:id,p_follow:follow})
  if(error)throw failure(error)
  if(data!==follow)throw Error('Following update could not be verified.')
  return follow
}

export async function pruneFollowing(client:SupabaseClient,owner:string){
  await verifyAccount(client,owner)
  const {data,error}=await client.rpc('offbeat_artist_prune_follows',{p_owner:owner})
  if(error)throw failure(error)
  return parseFollowing(data)
}
