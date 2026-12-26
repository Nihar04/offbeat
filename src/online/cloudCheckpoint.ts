import type { SupabaseClient } from '@supabase/supabase-js'
import { checkpointValid } from './checkpoint'
import type { Checkpoint } from './checkpoint'
export interface RemoteCheckpoint{
  owner_id:string;id:string;revision:number;updated_at:string;snapshot:Checkpoint
}
const columns='owner_id,id,revision,updated_at,snapshot'
function checkedRow(value:unknown,ownerId:string):RemoteCheckpoint{
  if(!value||typeof value!=='object')throw Error('Cloud checkpoint is missing.')
  const row=value as Partial<RemoteCheckpoint>
  if(row.owner_id!==ownerId||typeof row.id!=='string'||typeof row.revision!=='number'||!Number.isSafeInteger(row.revision)||row.revision<1||
    typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at))||!checkpointValid(row.snapshot))throw Error('Cloud checkpoint could not be validated. No local data was changed.')
  return row as RemoteCheckpoint
}
export async function verifyAccount(client:SupabaseClient,ownerId:string){
  const {data,error}=await client.auth.getUser()
  if(error||data.user?.id!==ownerId)throw Error('Online session changed or expired. Reconnect and try again.')
}
export async function readRemote(client:SupabaseClient,ownerId:string){
  await verifyAccount(client,ownerId)
  const {data,error}=await client.from('offbeat_checkpoints').select(columns).eq('owner_id',ownerId).maybeSingle()
  if(error)throw Error('Cloud read failed: '+error.message)
  return data===null?null:checkedRow(data,ownerId)
}
export async function uploadRemote(client:SupabaseClient,ownerId:string,snapshot:Checkpoint,expected:RemoteCheckpoint|null){
  if(!checkpointValid(snapshot)||expected&&expected.owner_id!==ownerId)throw Error('Checkpoint ownership could not be verified.')
  await verifyAccount(client,ownerId)
  const table=client.from('offbeat_checkpoints')
  const query=expected?table.update({snapshot}).eq('owner_id',ownerId).eq('id',expected.id).eq('revision',expected.revision):
    table.insert({owner_id:ownerId,snapshot})
  const {data,error}=await query.select(columns).maybeSingle()
  if(error)throw Error(error.code==='23505'?'Another device created a checkpoint. Refresh before retrying.':'Cloud upload failed: '+error.message)
  if(!data)throw Error('Cloud checkpoint changed on another device. Refresh before retrying.')
  return checkedRow(data,ownerId)
}
export async function deleteRemote(client:SupabaseClient,ownerId:string,expected:RemoteCheckpoint){
  if(expected.owner_id!==ownerId)throw Error('Checkpoint ownership could not be verified.')
  await verifyAccount(client,ownerId)
  const {data,error}=await client.from('offbeat_checkpoints').delete().eq('owner_id',ownerId).eq('id',expected.id).eq('revision',expected.revision).select('id').maybeSingle()
  if(error)throw Error('Cloud deletion failed: '+error.message)
  if(!data||data.id!==expected.id)throw Error('Cloud checkpoint changed on another device. Refresh before retrying.')
}
