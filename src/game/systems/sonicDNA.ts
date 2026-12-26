import { getSoundFragment, SOUND_FRAGMENTS } from '../entities/sounds'
import { DEFAULT_SAMPLE_OPTIONS } from '../../audio/sampleEngine'
import type { SampleOptions } from '../../audio/sampleEngine'
import { validDraft } from '../../stores/studioProjects'
import type { Composition, ProjectTrack } from '../../stores/studioProjects'
import type { ClubPerformanceProfile } from './clubRating'

export type SonicGroup='rhythm'|'melody'|'texture'
export type SonicArchetype='signal-forming'|'rhythm-architect'|'melody-weaver'|'atmosphere-sculptor'|'fusion-designer'
export interface SonicDNAProfile {
  archetype:SonicArchetype
  groups:Record<SonicGroup,number>|null
  distinctArrangements:number
  averageBpm:number|null
  averageSwing:number|null
  capturedCount:number
  soundTotal:number
  alteredCount:number
  ratedSets:number
  bestScore:number|null
}
export const SONIC_ARCHETYPES:Record<SonicArchetype,{name:string;description:string}>={
  'signal-forming':{name:'Signal forming',description:'Save an audible arrangement at The Crib to reveal your creative signature.'},
  'rhythm-architect':{name:'Rhythm Architect',description:'Percussion and rhythmic patterns lead your saved arrangements.'},
  'melody-weaver':{name:'Melody Weaver',description:'Bass lines and synthesizer notes lead your saved arrangements.'},
  'atmosphere-sculptor':{name:'Atmosphere Sculptor',description:'Textural sound fragments lead your saved arrangements.'},
  'fusion-designer':{name:'Fusion Designer',description:'No single sound family dominates your saved arrangements.'},
}
const GROUPS:SonicGroup[]=['rhythm','melody','texture']
const groupFor=(category:string):SonicGroup=>category==='texture'?'texture':category==='bass'||category==='synth'?'melody':'rhythm'
const close=(a:number,b:number)=>Math.abs(a-b)<1e-6
const round=(n:number)=>Math.round(n*1e6)/1e6
const zeros=():Record<SonicGroup,number>=>({rhythm:0,melody:0,texture:0})
interface VaultEvidence {ownerId:string|null;captured:readonly {soundId:string;options:SampleOptions}[]}

function validOptions(value:SampleOptions|undefined):value is SampleOptions {
  return !!value&&Number.isFinite(value.pitch)&&value.pitch>=-12&&value.pitch<=12&&
    Number.isFinite(value.cutoff)&&value.cutoff>=200&&value.cutoff<=18000&&
    Number.isFinite(value.duration)&&value.duration>=.5&&value.duration<=2
}
function trackFingerprint(t:ProjectTrack){
  return {
    soundId:t.soundId,steps:t.steps,
    notes:t.notes.map((note,i)=>t.steps[i]?note:0),
    options:{pitch:round(t.options.pitch),cutoff:round(t.options.cutoff),duration:round(t.options.duration)},
  }
}

// Percentages are programmed-step shares, NOT observed audio intensity or a
// skill score. Each distinct effective arrangement has equal weight.
export function deriveSonicDNA(ownerId:string,vault:VaultEvidence,projects:readonly Composition[],performance:ClubPerformanceProfile|undefined):SonicDNAProfile {
  const captured=new Map<string,SampleOptions>()
  if(ownerId&&vault.ownerId===ownerId){
    for(const item of vault.captured){
      if(getSoundFragment(item.soundId)&&validOptions(item.options))captured.set(item.soundId,item.options)
    }
  }
  const alteredCount=[...captured.values()].filter(options=>
    !close(options.pitch,DEFAULT_SAMPLE_OPTIONS.pitch)||
    !close(options.cutoff,DEFAULT_SAMPLE_OPTIONS.cutoff)||
    !close(options.duration,DEFAULT_SAMPLE_OPTIONS.duration)).length
  const totals=zeros()
  let bpm=0,swing=0
  const seen=new Set<string>()
  if(ownerId)for(const project of projects){
    if(project.ownerId!==ownerId||!validDraft(project.draft))continue
    const draft=project.draft
    if(draft.masterVolume<=0||!draft.tracks.every(t=>captured.has(t.soundId)))continue
    const solo=draft.tracks.some(t=>t.solo)
    const active=draft.tracks.filter(t=>!t.muted&&t.volume>0&&(!solo||t.solo)&&t.steps.some(Boolean))
      .sort((a,b)=>a.soundId.localeCompare(b.soundId))
    if(!active.length)continue
    // Exclude copies, renames, inactive note edits, and gain-only variations.
    const key=JSON.stringify({bpm:round(draft.bpm),swing:round(draft.swing),tracks:active.map(trackFingerprint)})
    if(seen.has(key))continue
    seen.add(key)
    const events=zeros()
    let eventCount=0
    for(const track of active){
      const sound=getSoundFragment(track.soundId)!
      const steps=track.steps.filter(Boolean).length
      events[groupFor(sound.category)]+=steps
      eventCount+=steps
    }
    for(const group of GROUPS)totals[group]+=events[group]/eventCount
    bpm+=draft.bpm;swing+=draft.swing
  }
  let groups:Record<SonicGroup,number>|null=null
  let archetype:SonicArchetype='signal-forming'
  if(seen.size){
    const percentages=GROUPS.map(g=>({group:g,value:totals[g]/seen.size*100}))
    groups=zeros()
    for(const entry of percentages)groups[entry.group]=Math.floor(entry.value)
    let remaining=100-Object.values(groups).reduce((sum,value)=>sum+value,0)
    for(const entry of [...percentages].sort((a,b)=>(b.value%1)-(a.value%1))){
      if(remaining<=0)break
      groups[entry.group]++;remaining--
    }
    const dominant=[...percentages].sort((a,b)=>b.value-a.value)[0]
    archetype=dominant.value<55?'fusion-designer':dominant.group==='rhythm'?'rhythm-architect':dominant.group==='melody'?'melody-weaver':'atmosphere-sculptor'
  }
  const ratedSets=Number.isInteger(performance?.completedSets)&&performance!.completedSets>0?performance!.completedSets:0
  const best=performance?.bestScore
  const bestScore=ratedSets>0&&typeof best==='number'&&Number.isInteger(best)&&best>=0&&best<=100?best:null
  return {archetype,groups,distinctArrangements:seen.size,
    averageBpm:seen.size?Math.round(bpm/seen.size):null,averageSwing:seen.size?Math.round(swing/seen.size):null,
    capturedCount:captured.size,soundTotal:SOUND_FRAGMENTS.length,alteredCount,ratedSets,bestScore}
}
