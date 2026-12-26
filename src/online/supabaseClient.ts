/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
const url=(import.meta.env.VITE_OFFBEAT_SUPABASE_URL as string|undefined)?.trim()??''
const key=(import.meta.env.VITE_OFFBEAT_SUPABASE_PUBLISHABLE_KEY as string|undefined)?.trim()??''
function publicKey(k:string){
  if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(k))return true
  try{
    const parts=k.split('.')
    if(parts.length!==3)return false
    return JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'
  }catch{return false}
}
function validURL(u:string){
  try{const parsed=new URL(u);return parsed.protocol==='https:'&&parsed.pathname==='/'&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash}
  catch{return false}
}
export const onlineConfigured=validURL(url)&&publicKey(key)
let client:SupabaseClient|null=null
export function cloudClient(){
  if(!onlineConfigured)throw Error('Online account is not configured. Local play and file checkpoints still work.')
  if(!client)client=createClient(url,key,{auth:{
    persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,
    storageKey:'offbeat-online-auth-v1:'+new URL(url).origin,
  }})
  return client
}
