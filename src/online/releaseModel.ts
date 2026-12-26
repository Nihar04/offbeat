import { validDraft,ownsDraft } from '../stores/studioProjects'
import type { StudioDraft } from '../stores/studioProjects'
import type { Checkpoint } from './checkpoint'
import { validArtistId,validHandle } from './socialModel'
export const RELEASE_LIMIT=30,FAVORITE_LIMIT=200,RELEASE_PAGE_SIZE=24
export type ReleaseMode='discover'|'following'|'favorites'
export interface ReleaseCursor{time:string;id:string}
export interface ReleaseCard{release_id:string;artist_id:string;artist_handle:string;artist_name:string;title:string;description:string;bpm:number;layers:number;published_at:string|null}
export interface PublicRelease extends ReleaseCard{published_at:string;arrangement:StudioDraft}
export interface OwnRelease extends ReleaseCard{arrangement:StudioDraft;published:boolean;revision:number;updated_at:string}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const exact=(v:object,ks:string[])=>Object.keys(v).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(v,k))
const validText=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v===v.trim()&&Array.from(v).length>=min&&Array.from(v).length<=max&&!/[\u0000-\u001f\u007f-\u009f]/u.test(v)
const date=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))
export function makeAudibleSnapshot(d:StudioDraft):StudioDraft{
  if(!validDraft(d)||d.masterVolume<=0)throw Error('Save a valid composition with positive master volume.')
  const solo=d.tracks.some(t=>t.solo)
  const tracks=d.tracks.filter(t=>!t.muted&&t.volume>0&&(!solo||t.solo)&&t.steps.some(Boolean)).map(t=>({
    soundId:t.soundId,options:{pitch:t.options.pitch,cutoff:t.options.cutoff,duration:t.options.duration},
    steps:[...t.steps],notes:t.notes.map((n,i)=>t.steps[i]?n:0),volume:t.volume,muted:false,solo:false
  }))
  if(!tracks.length)throw Error('No audible steps. Adjust the composition in the Studio and save it first.')
  return {bpm:d.bpm,swing:d.swing,masterVolume:d.masterVolume,tracks}
}
export function snapshotProject(c:Checkpoint|null,id:string){
  if(!c)throw Error("No local checkpoint. Save & Exit first.")
  const p=c.projects.find(x=>x.id===id&&x.ownerId===c.player.id)
  if(!p||!ownsDraft(p.draft,c.captured.map(x=>x.soundId)))throw Error('This saved composition is unavailable. Refresh the local list.')
  return makeAudibleSnapshot(p.draft)
}
export function parseArrangement(v:unknown):StudioDraft{
  if(!validDraft(v)||!exact(v,['bpm','swing','masterVolume','tracks'])||v.masterVolume<=0||!v.tracks.length||
    v.tracks.some(t=>!exact(t,['soundId','options','steps','notes','volume','muted','solo'])||!exact(t.options,['pitch','cutoff','duration'])||t.volume<=0||t.muted||t.solo||!t.steps.some(Boolean)||t.notes.some((n,i)=>!t.steps[i]&&n!==0)))
    throw Error('Release arrangement failed validation.')
  return makeAudibleSnapshot(v)
}
export function cleanRelease(title:string,description:string,arrangement:StudioDraft){
  const t=title.trim(),d=description.trim()
  if(!validText(t,1,64))throw Error('Enter a title (1–64 characters, one line).')
  if(!validText(d,0,200))throw Error('Description must be a single line, at most 200 characters.')
  return {title:t,description:d,arrangement:parseArrangement(arrangement)}
}
export function parseCard(v:unknown,pub=true):ReleaseCard{
  if(!obj(v)||!validArtistId(v.release_id)||!validArtistId(v.artist_id)||!validHandle(v.artist_handle)||!validText(v.artist_name,1,40)||!validText(v.title,1,64)||!validText(v.description,0,200)||
    typeof v.bpm!=='number'||!Number.isFinite(v.bpm)||v.bpm<60||v.bpm>180||typeof v.layers!=='number'||!Number.isInteger(v.layers)||v.layers<1||v.layers>6||!(date(v.published_at)||(!pub&&v.published_at===null)))throw Error('Release card failed validation.')
  return {release_id:v.release_id,artist_id:v.artist_id,artist_handle:v.artist_handle,artist_name:v.artist_name,title:v.title,description:v.description,bpm:v.bpm,layers:v.layers,published_at:v.published_at}
}
function checkMix(c:ReleaseCard,a:StudioDraft){if(c.bpm!==a.bpm||c.layers!==a.tracks.length)throw Error('Release metadata does not match the arrangement.')}
export function parsePublic(v:unknown):PublicRelease{
  if(!obj(v))throw Error('Invalid public release.')
  const c=parseCard(v),arrangement=parseArrangement(v.arrangement)
  checkMix(c,arrangement)
  return {...c,published_at:c.published_at!,arrangement}
}
export function parseOwn(v:unknown):OwnRelease{
  if(!obj(v)||typeof v.published!=='boolean'||typeof v.revision!=='number'||!Number.isSafeInteger(v.revision)||v.revision<1||!date(v.updated_at))throw Error('Invalid private release.')
  const c=parseCard(v,v.published),arrangement=parseArrangement(v.arrangement);checkMix(c,arrangement)
  return {...c,arrangement,published:v.published,revision:v.revision,updated_at:v.updated_at}
}
function list<T extends ReleaseCard>(v:unknown,max:number,fn:(x:unknown)=>T):T[]{
  if(!Array.isArray(v)||v.length>max)throw Error('Invalid release list.')
  const rows=v.map(fn);if(new Set(rows.map(r=>r.release_id)).size!==rows.length)throw Error('Duplicate release entries.')
  return rows
}
export function parseOwnList(v:unknown){return list(v,RELEASE_LIMIT,parseOwn)}
export function parseDirectory(v:unknown){
  const all=list(v,RELEASE_PAGE_SIZE+1,x=>parseCard(x)),rows=all.slice(0,RELEASE_PAGE_SIZE),last=rows[rows.length-1]
  return {rows,next:all.length>RELEASE_PAGE_SIZE?{time:last.published_at!,id:last.release_id}:null}
}
export function parseFavorites(v:unknown):string[]{
  if(!Array.isArray(v)||v.length>FAVORITE_LIMIT||!v.every(validArtistId)||new Set(v).size!==v.length)throw Error('Invalid private favorites list.')
  return v
}
export function releaseLink(base:string,id:string){if(!validArtistId(id))throw Error('Invalid release link.');const url=new URL(base);url.hash='';url.search='';url.searchParams.set('release',id);return url.toString()}
