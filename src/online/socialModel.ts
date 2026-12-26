import { deriveSonicDNA, SONIC_ARCHETYPES } from '../game/systems/sonicDNA'
import type { SonicArchetype } from '../game/systems/sonicDNA'
import type { Checkpoint } from './checkpoint'
export const ARTIST_STYLES=['exploring','rhythm','melody','texture','hybrid'] as const
export type ArtistStyle=typeof ARTIST_STYLES[number]
export const STYLE_LABELS:Record<ArtistStyle,string>={exploring:'Still exploring',rhythm:'Rhythm',melody:'Melody',texture:'Texture',hybrid:'Hybrid'}
export const SOCIAL_PAGE_SIZE=24
export const FOLLOW_LIMIT=200
const reserved=new Set(['admin','administrator','offbeat','support','system','moderator','official','null','undefined'])
export interface PublicDNA{
  dna_archetype:SonicArchetype|null;dna_rhythm:number|null;dna_melody:number|null;dna_texture:number|null
}
export const emptyDNA=():PublicDNA=>({dna_archetype:null,dna_rhythm:null,dna_melody:null,dna_texture:null})
export interface ArtistDraft extends PublicDNA{handle:string;display_name:string;bio:string;style:ArtistStyle}
export interface PublicArtist extends ArtistDraft{artist_id:string}
export interface OwnArtist extends PublicArtist{published:boolean;revision:number;updated_at:string}
export interface ArtistFilters{prefix:string;style:ArtistStyle|null;following:boolean}
export const blankArtist=():ArtistDraft=>({handle:'',display_name:'',bio:'',style:'exploring',...emptyDNA()})
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
export const validArtistId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
export const validHandle=(handle:unknown):handle is string=>typeof handle==='string'&&/^[a-z][a-z0-9_]{2,19}$/.test(handle)&&!reserved.has(handle)
export const validStyle=(style:unknown):style is ArtistStyle=>ARTIST_STYLES.some(s=>s===style)
const validText=(s:unknown,min:number,max:number):s is string=>typeof s==='string'&&s===s.trim()&&Array.from(s).length>=min&&Array.from(s).length<=max&&!/[\u0000-\u001f\u007f-\u009f]/u.test(s)
const part=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=100
function validDNA(v:Record<string,unknown>){
  if(v.dna_archetype===null||v.dna_archetype==='signal-forming')return v.dna_rhythm===null&&v.dna_melody===null&&v.dna_texture===null
  return typeof v.dna_archetype==='string'&&Object.prototype.hasOwnProperty.call(SONIC_ARCHETYPES,v.dna_archetype)&&part(v.dna_rhythm)&&part(v.dna_melody)&&part(v.dna_texture)&&v.dna_rhythm+v.dna_melody+v.dna_texture===100
}
export function validateDraft(draft:unknown):draft is ArtistDraft{
  return obj(draft)&&validHandle(draft.handle)&&validText(draft.display_name,1,40)&&validText(draft.bio,0,200)&&validStyle(draft.style)&&validDNA(draft)
}
export function cleanedDraft(draft:ArtistDraft):ArtistDraft{
  const next:ArtistDraft={handle:draft.handle.trim().toLowerCase(),display_name:draft.display_name.trim(),bio:draft.bio.trim(),style:draft.style,
    dna_archetype:draft.dna_archetype,dna_rhythm:draft.dna_rhythm,dna_melody:draft.dna_melody,dna_texture:draft.dna_texture}
  if(!validHandle(next.handle))throw Error('Handle: 3–20 characters, start with a letter; use lowercase letters, numbers or underscores. Reserved names are unavailable.')
  if(!validText(next.display_name,1,40))throw Error('Enter a display name (1–40 characters, one line).')
  if(!validText(next.bio,0,200))throw Error('Bio must be a single line, at most 200 characters.')
  if(!validateDraft(next))throw Error('Invalid style or Sonic DNA summary.')
  return next
}
export function publicDNA(checkpoint:Checkpoint):PublicDNA{
  // Deliberate allowlist: no account/guest identifiers, XP, credits, scores,
  // project names, drafts, captured IDs or arrangement details leave this function.
  const dna=deriveSonicDNA(checkpoint.player.id,{ownerId:checkpoint.player.id,captured:checkpoint.captured},checkpoint.projects,checkpoint.player.clubPerformance)
  return {dna_archetype:dna.archetype,dna_rhythm:dna.groups?.rhythm??null,dna_melody:dna.groups?.melody??null,dna_texture:dna.groups?.texture??null}
}
export function parseArtist(v:unknown):PublicArtist{
  if(!obj(v)||!validArtistId(v.artist_id)||!validateDraft(v))throw Error('Artist profile response could not be validated.')
  return {artist_id:v.artist_id,handle:v.handle,display_name:v.display_name,bio:v.bio,style:v.style,dna_archetype:v.dna_archetype,
    dna_rhythm:v.dna_rhythm,dna_melody:v.dna_melody,dna_texture:v.dna_texture}
}
export function parseOwnArtist(v:unknown):OwnArtist{
  if(!obj(v)||typeof v.published!=='boolean'||typeof v.revision!=='number'||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.updated_at!=='string'||!Number.isFinite(Date.parse(v.updated_at)))throw Error('Your profile response could not be validated.')
  return {...parseArtist(v),published:v.published,revision:v.revision,updated_at:v.updated_at}
}
export function toDraft(p:PublicArtist):ArtistDraft{
  return {handle:p.handle,display_name:p.display_name,bio:p.bio,style:p.style,dna_archetype:p.dna_archetype,dna_rhythm:p.dna_rhythm,dna_melody:p.dna_melody,dna_texture:p.dna_texture}
}
export function parseDirectory(v:unknown){
  if(!Array.isArray(v)||v.length>SOCIAL_PAGE_SIZE+1)throw Error('Artist directory response could not be validated.')
  const all=v.map(parseArtist),ids=new Set<string>()
  for(const item of all){if(ids.has(item.artist_id))throw Error('Duplicate artist result. Refresh the directory.');ids.add(item.artist_id)}
  const rows=all.slice(0,SOCIAL_PAGE_SIZE)
  return {rows,next:all.length>SOCIAL_PAGE_SIZE?rows[rows.length-1].handle:null}
}
export function parseFollowing(v:unknown):string[]{
  if(!Array.isArray(v)||v.length>FOLLOW_LIMIT||!v.every(validArtistId)||new Set(v).size!==v.length)throw Error('Following list could not be validated.')
  return v
}
export function artistLink(base:string,id:string){
  if(!validArtistId(id))throw Error('Invalid artist link.')
  const url=new URL(base);url.hash='';url.search='';url.searchParams.set('artist',id);return url.toString()
}
