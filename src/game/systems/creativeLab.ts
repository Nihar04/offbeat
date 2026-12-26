// Creative constraints evaluate the user's existing local drafts and library.
// They never create a pattern, play audio, award XP, write a save or publish.
import { DEFAULT_SAMPLE_OPTIONS } from '../../audio/sampleEngine'
import { isMelodic } from '../../audio/studioMusic'
import { getSoundFragment,SOUND_FRAGMENTS } from '../entities/sounds'
import { validDraft,ownsDraft } from '../../stores/studioProjects'
import type { Composition,ProjectTrack } from '../../stores/studioProjects'
export interface MixMetrics{
  bpm:number;swing:number;layers:number;events:number;rhythmLayers:number;rhythmEvents:number;
  bassLayers:number;textureLayers:number;families:number;offbeatEvents:number;emptyColumns:number;
  melodicNotes:number;alteredLayers:number
}
export type MetricKey=keyof MixMetrics
type Rule={metric:MetricKey;min:number;max?:number;label:string}
export interface CreativeBrief{id:string;title:string;category:'Rhythm'|'Melody'|'Texture'|'Mix';description:string;rules:readonly Rule[]}
const min=(metric:MetricKey,value:number,label:string):Rule=>({metric,min:value,label})
const range=(metric:MetricKey,lo:number,hi:number,label:string):Rule=>({metric,min:lo,max:hi,label})
export const CREATIVE_BRIEFS:readonly CreativeBrief[]=[
  {id:'first-loop',title:'First Loop',category:'Mix',description:'Keep the first experiment simple: make an audible looping arrangement.',rules:[min('layers',1,'At least one audible layer'),min('events',4,'At least four active steps across audible layers')]},
  {id:'minimal-motion',title:'Minimal Motion',category:'Mix',description:'Limit the arrangement and leave room for each sound.',rules:[range('layers',2,2,'Exactly two audible layers'),range('events',4,10,'Four to ten active steps in total')]},
  {id:'pulse-lab',title:'Pulse Lab',category:'Rhythm',description:'Explore the rhythmic relationship between percussion instruments.',rules:[min('rhythmLayers',2,'At least two audible percussion layers'),min('rhythmEvents',10,'At least ten percussion steps')]},
  {id:'offbeat-pocket',title:'Offbeat Pocket',category:'Rhythm',description:'Experiment with swing and displaced rhythmic events.',rules:[range('swing',20,45,'Swing between 20% and 45%'),min('offbeatEvents',5,'At least five active steps on even-numbered sequencer positions')]},
  {id:'bass-space',title:'Bass & Space',category:'Texture',description:'Combine a low-end layer and an atmospheric layer in a restrained mix.',rules:[min('bassLayers',1,'Audible bass layer'),min('textureLayers',1,'Audible texture layer'),range('layers',2,3,'Two or three audible layers')]},
  {id:'melody-shapes',title:'Melody Shapes',category:'Melody',description:'Use the note editor to explore variety on one melodic instrument.',rules:[min('melodicNotes',3,'Three distinct active note offsets on one melodic layer'),min('events',4,'At least four active steps in total')]},
  {id:'slow-motion',title:'Slow Motion',category:'Mix',description:'Explore a slower and sparser arrangement.',rules:[range('bpm',60,90,'Tempo between 60 and 90 BPM'),range('events',1,12,'No more than twelve active steps'),min('layers',2,'At least two audible layers')]},
  {id:'high-voltage',title:'High Voltage',category:'Rhythm',description:'Explore energy at a faster tempo using multiple instruments.',rules:[range('bpm',140,180,'Tempo between 140 and 180 BPM'),min('layers',3,'At least three audible layers'),min('events',12,'At least twelve active steps')]},
  {id:'all-frequencies',title:'All Frequencies',category:'Mix',description:'Combine rhythmic, melodic and atmospheric sound families.',rules:[range('families',3,3,'All three sound families audible'),min('layers',3,'At least three audible layers'),min('events',12,'At least twelve active steps')]},
  {id:'silence-space',title:'Silence & Space',category:'Texture',description:'Experiment with deliberate space across the whole sequencer.',rules:[range('layers',2,3,'Two or three audible layers'),min('emptyColumns',5,'At least five completely empty step columns')]},
  {id:'sculpt-signal',title:'Sculpt the Signal',category:'Texture',description:'Use the SoundVault mutation controls to shape audible instruments.',rules:[min('alteredLayers',2,'At least two audible layers with modified sound options'),min('events',6,'At least six active steps')]},
  {id:'full-spectrum',title:'Full Spectrum',category:'Mix',description:'Bring every original captured instrument into one audible arrangement.',rules:[range('layers',6,6,'All six original instruments audible'),min('events',16,'At least sixteen active steps')]},
]
export const getBrief=(id:unknown)=>CREATIVE_BRIEFS.find(b=>b.id===id)
export const BRIEF_TOTAL=CREATIVE_BRIEFS.length
export function dailyBrief(now=Date.now()){
  if(!Number.isFinite(now))throw Error('Invalid daily brief date.')
  const date=new Date(now),day=Math.floor(now/86400000)
  const brief=CREATIVE_BRIEFS[((day%BRIEF_TOTAL)+BRIEF_TOTAL)%BRIEF_TOTAL]
  return {date:date.toISOString().slice(0,10),brief}
}
type Analysis={metrics:MixMetrics|null;error:string}
const invalid=(error:string):Analysis=>({metrics:null,error})
function altered(t:ProjectTrack){
  return (['pitch','cutoff','duration'] as const).some(key=>Math.abs(t.options[key]-DEFAULT_SAMPLE_OPTIONS[key])>1e-6)
}
// Every count matches saved mixer semantics, not global device mute, audio
// loudness, aesthetic quality or skill. Inactive notes and hidden layers
// have no effect. This function does not mutate or render the arrangement.
export function analyzeDraft(draft:unknown,capturedIds:readonly string[]):Analysis{
  if(!validDraft(draft))return invalid('Invalid arrangement.')
  if(!ownsDraft(draft,capturedIds))return invalid('Arrangement includes sounds not owned by this guest.')
  // Dense step/note arrays are required even for transient in-memory drafts.
  if(draft.tracks.some(t=>!Array.from(t.steps).every(x=>typeof x==='boolean')||!Array.from(t.notes).every(x=>typeof x==='number'&&Number.isInteger(x))))return invalid('Invalid arrangement.')
  if(draft.masterVolume<=0)return invalid('Raise the saved master volume above zero.')
  const solo=draft.tracks.some(t=>t.solo)
  const tracks=draft.tracks.filter(t=>!t.muted&&t.volume>0&&(!solo||t.solo)&&t.steps.some(Boolean))
  if(!tracks.length)return invalid('Enable at least one audible layer with an active step.')
  const m:MixMetrics={bpm:draft.bpm,swing:draft.swing,layers:tracks.length,events:0,rhythmLayers:0,rhythmEvents:0,bassLayers:0,textureLayers:0,families:0,offbeatEvents:0,emptyColumns:0,melodicNotes:0,alteredLayers:0}
  const filled=new Set<number>(),families=new Set<string>()
  for(const t of tracks){
    const sound=getSoundFragment(t.soundId)!
    const percussion=!isMelodic(sound),family=percussion?'rhythm':sound.category==='texture'?'texture':'melody'
    families.add(family)
    if(percussion)m.rhythmLayers++
    if(sound.category==='bass')m.bassLayers++
    if(sound.category==='texture')m.textureLayers++
    if(altered(t))m.alteredLayers++
    const offsets=new Set<number>()
    for(let i=0;i<16;i++)if(t.steps[i]){
      filled.add(i);m.events++
      if(percussion)m.rhythmEvents++
      if(i%2===1)m.offbeatEvents++
      if(!percussion)offsets.add(t.notes[i])
    }
    m.melodicNotes=Math.max(m.melodicNotes,offsets.size)
  }
  m.families=families.size;m.emptyColumns=16-filled.size
  return {metrics:m,error:''}
}
export interface Criterion{label:string;observed:number|null;passed:boolean}
export interface Evaluation{matches:boolean;criteria:Criterion[];error:string}
export function evaluateBrief(brief:CreativeBrief,analysis:Analysis):Evaluation{
  const metrics=analysis.metrics
  const criteria=brief.rules.map(rule=>{
    const observed=metrics?metrics[rule.metric]:null
    return {label:rule.label,observed,passed:observed!==null&&observed>=rule.min&&(rule.max===undefined||observed<=rule.max)}
  })
  return {matches:metrics!==null&&criteria.every(c=>c.passed),criteria,error:analysis.error}
}
export interface ProjectEvidence{project:Composition;analysis:Analysis}
export function libraryEvidence(ownerId:string|null,vaultOwner:string|null,captured:readonly {soundId:string}[],projects:readonly Composition[]|null):ProjectEvidence[]|null{
  if(!ownerId||ownerId!==vaultOwner||projects===null)return null
  const ownedIds=SOUND_FRAGMENTS.filter(sound=>captured.some(c=>c.soundId===sound.id)).map(s=>s.id)
  const seen=new Set<string>(),evidence:ProjectEvidence[]=[]
  for(const p of projects){
    if(p.ownerId!==ownerId||seen.has(p.id))continue
    seen.add(p.id)
    evidence.push({project:p,analysis:analyzeDraft(p.draft,ownedIds)})
  }
  return evidence
}
export function briefMatches(brief:CreativeBrief,evidence:ProjectEvidence[]|null){
  if(evidence===null)return null
  return evidence.filter(e=>evaluateBrief(brief,e.analysis).matches)
}
export function labProgress(evidence:ProjectEvidence[]|null){
  return evidence===null?null:CREATIVE_BRIEFS.filter(brief=>(briefMatches(brief,evidence)?.length??0)>0).length
}
// Optional tab-scoped UI preference only. It is not a challenge receipt,
// gameplay state, reward, save-file field, or a cloud record.
export interface BriefPreference{getItem(key:string):string|null;setItem(key:string,value:string):void}
const key=(ownerId:string)=>'offbeat-lab-pin-v1:'+ownerId
export function readPinnedBrief(storage:Pick<BriefPreference,'getItem'>,ownerId:string|null){
  if(!ownerId)return null
  try{return getBrief(storage.getItem(key(ownerId)))?.id??null}catch{return null}
}
export function pinBrief(storage:Pick<BriefPreference,'setItem'>,ownerId:string|null,briefId:string){
  if(!ownerId||!getBrief(briefId))return false
  try{storage.setItem(key(ownerId),briefId);return true}catch{return false}
}
