import type { SupabaseClient } from '@supabase/supabase-js'
import { verifyAccount } from './cloudCheckpoint'
import { validArtistId } from './socialModel'
import { cleanReport,parseCommunity,parseReceipt } from './communityModel'
import type { TargetKind,ReportReason } from './communityModel'
function failure(e:{code?:string;message?:string}){
  if(e.code==='PGRST202'||e.code==='42883')return Error('Community setup missing. Run offbeat-community.sql in your OFFBEAT project.')
  return Error(e.message||'Community request failed.')
}
export async function getCommunity(c:SupabaseClient,owner:string){
  await verifyAccount(c,owner)
  const {data,error}=await c.rpc('offbeat_community_state',{p_owner:owner})
  if(error)throw failure(error)
  return parseCommunity(data)
}
export async function setMute(c:SupabaseClient,owner:string,artist:string,mute:boolean){
  if(!validArtistId(artist)||typeof mute!=='boolean')throw Error('Invalid mute request.')
  await verifyAccount(c,owner)
  const {data,error}=await c.rpc('offbeat_community_mute',{p_owner:owner,p_artist:artist,p_mute:mute})
  if(error)throw failure(error)
  if(data!==mute)throw Error('Mute update could not be verified. Refresh before retrying.')
  return mute
}
export async function sendReport(c:SupabaseClient,owner:string,kind:TargetKind,id:string,reason:ReportReason,details:string){
  const d=cleanReport(kind,id,reason,details)
  await verifyAccount(c,owner)
  const {data,error}=await c.rpc('offbeat_community_report',{p_owner:owner,p_kind:d.kind,p_target:d.id,p_reason:d.reason,p_details:d.details})
  if(error)throw failure(error)
  const receipt=parseReceipt(data)
  if(receipt.target_kind!==kind||receipt.target_id.toLowerCase()!==id.toLowerCase())throw Error('Report receipt did not match. Refresh before retrying.')
  return receipt
}
