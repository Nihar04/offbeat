import { validArtistId,validHandle } from './socialModel'
export const MUTE_LIMIT=200,REPORT_LIMIT=100,OPEN_REPORT_LIMIT=20
export const REPORT_REASONS=['harassment','impersonation','explicit','spam','rights','other'] as const
export type ReportReason=typeof REPORT_REASONS[number]
export const REASON_LABELS:Record<ReportReason,string>={
  harassment:'Harassment or hateful content',impersonation:'Impersonation',explicit:'Threatening or explicit content',
  spam:'Spam or misleading content',rights:'Rights concern',other:'Other concern'
}
export type TargetKind='artist'|'release'
export interface MutedArtist{artist_id:string;handle:string|null;display_name:string|null}
export interface ReportReceipt{report_id:string;target_kind:TargetKind;target_id:string;reason:ReportReason;status:'pending'|'reviewed';created_at:string}
export interface HeldArtist{artist_id:string;handle:string}
export interface HeldRelease{release_id:string;title:string}
export interface CommunityState{mutes:MutedArtist[];reports:ReportReceipt[];held_artist:HeldArtist|null;held_releases:HeldRelease[]}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const validText=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v===v.trim()&&Array.from(v).length>=min&&Array.from(v).length<=max&&!/[\u0000-\u001f\u007f-\u009f]/u.test(v)
export const validKind=(v:unknown):v is TargetKind=>v==='artist'||v==='release'
export const validReason=(v:unknown):v is ReportReason=>REPORT_REASONS.some(r=>r===v)
export function cleanReport(kind:TargetKind,id:string,reason:ReportReason,details:string){
  if(!validKind(kind)||!validArtistId(id)||!validReason(reason))throw Error('Choose a valid report reason.')
  const text=details.trim()
  if(!validText(text,0,240))throw Error('Additional context must be a single line, 240 characters or fewer.')
  return {kind,id,reason,details:text}
}
export function parseMuted(v:unknown):MutedArtist{
  if(!obj(v)||!validArtistId(v.artist_id))throw Error('Invalid muted artist.')
  if(v.handle===null&&v.display_name===null)return {artist_id:v.artist_id,handle:null,display_name:null}
  if(!validHandle(v.handle)||!validText(v.display_name,1,40))throw Error('Invalid muted artist label.')
  return {artist_id:v.artist_id,handle:v.handle,display_name:v.display_name}
}
export function parseReceipt(v:unknown):ReportReceipt{
  if(!obj(v)||!validArtistId(v.report_id)||!validKind(v.target_kind)||!validArtistId(v.target_id)||!validReason(v.reason)||
    (v.status!=='pending'&&v.status!=='reviewed')||typeof v.created_at!=='string'||!Number.isFinite(Date.parse(v.created_at)))throw Error('Invalid report receipt.')
  // Deliberately exclude any moderation notes, reporter identity, target content or other data.
  return {report_id:v.report_id,target_kind:v.target_kind,target_id:v.target_id,reason:v.reason,status:v.status,created_at:v.created_at}
}
function parseHeldArtist(v:unknown):HeldArtist|null{
  if(v===null)return null
  if(!obj(v)||!validArtistId(v.artist_id)||!validHandle(v.handle))throw Error('Invalid artist hold.')
  return {artist_id:v.artist_id,handle:v.handle}
}
function parseHeldRelease(v:unknown):HeldRelease{
  if(!obj(v)||!validArtistId(v.release_id)||!validText(v.title,1,64))throw Error('Invalid release hold.')
  return {release_id:v.release_id,title:v.title}
}
function parseList<T>(v:unknown,max:number,parse:(v:unknown)=>T,id:(v:T)=>string):T[]{
  if(!Array.isArray(v)||v.length>max)throw Error('Community list could not be validated.')
  const list=v.map(parse)
  if(new Set(list.map(id)).size!==list.length)throw Error('Duplicate community entries.')
  return list
}
export function parseCommunity(v:unknown):CommunityState{
  if(!obj(v))throw Error('Community settings could not be validated.')
  const mutes=parseList(v.mutes,MUTE_LIMIT,parseMuted,x=>x.artist_id)
  const reports=parseList(v.reports,REPORT_LIMIT,parseReceipt,x=>x.report_id)
  if(new Set(reports.map(r=>r.target_kind+':'+r.target_id)).size!==reports.length||reports.filter(r=>r.status==='pending').length>OPEN_REPORT_LIMIT)
    throw Error('Report receipts could not be validated.')
  return {mutes,reports,held_artist:parseHeldArtist(v.held_artist),held_releases:parseList(v.held_releases,30,parseHeldRelease,x=>x.release_id)}
}
export function communityHref(){return window.location.pathname+'?community=1'}
