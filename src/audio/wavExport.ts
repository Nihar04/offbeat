import { getSoundFragment } from '../game/entities/sounds'
import { validDraft } from '../stores/studioProjects'
import type { StudioDraft } from '../stores/studioProjects'
import type { SoundFragment } from '../game/entities/sounds'
import type { SampleOptions } from './sampleEngine'
import { stepSampleOptions } from './studioMusic'
import { voiceDuration, makeNoiseBuffer, scheduleVoice } from './soundVoice'

export const WAV_SAMPLE_RATE=44100
export const WAV_CHANNELS=2
export const WAV_BAR_OPTIONS=[4,8,16] as const
export type WavBars=typeof WAV_BAR_OPTIONS[number]
export interface ExportNote{sound:SoundFragment;options:SampleOptions;time:number}
export interface ExportTrack{soundId:string;volume:number;notes:ExportNote[]}
export interface WavPlan{
  bars:WavBars;bpm:number;swing:number;masterVolume:number;tracks:ExportTrack[];
  musicalDuration:number;renderDuration:number;frames:number;noteCount:number
}
export function buildWavPlan(draft:StudioDraft,bars:WavBars):WavPlan{
  if(!validDraft(draft))throw new Error('The saved composition is invalid.')
  if(!WAV_BAR_OPTIONS.includes(bars))throw new Error('Choose 4, 8 or 16 bars.')
  if(draft.masterVolume<=0)throw new Error('Set a positive master volume and save the composition first.')
  const solo=draft.tracks.some(t=>t.solo)
  const active=draft.tracks.filter(t=>!t.muted&&t.volume>0&&(!solo||t.solo)&&t.steps.some(Boolean))
  if(!active.length)throw new Error('No audible steps in this saved composition. Adjust the mixer or pattern and save again.')
  const base=60/draft.bpm/4,swing=draft.swing/100
  // Pairwise timing is exact at each beat boundary, matching the live
  // transport's long-even, short-odd sixteenth notes.
  const offset=(step:number)=>Math.floor(step/2)*2*base+(step%2?base*(1+swing):0)
  const musicalDuration=bars*16*base
  let lastEnd=0,noteCount=0
  const tracks=active.map(t=>{
    const sound=getSoundFragment(t.soundId)!
    const notes:ExportNote[]=[]
    for(let bar=0;bar<bars;bar++)for(let step=0;step<16;step++){
      if(!t.steps[step])continue
      const options=stepSampleOptions(sound,t.options,t.notes[step])
      const time=bar*16*base+offset(step)
      notes.push({sound,options,time})
      lastEnd=Math.max(lastEnd,time+voiceDuration(sound,options)+.02)
      noteCount++
    }
    return {soundId:t.soundId,volume:t.volume,notes}
  })
  // Include full final sound envelopes, plus a short compressor release.
  const frames=Math.ceil((Math.max(musicalDuration,lastEnd)+.12)*WAV_SAMPLE_RATE)
  return {bars,bpm:draft.bpm,swing:draft.swing,masterVolume:draft.masterVolume,tracks,
    musicalDuration,renderDuration:frames/WAV_SAMPLE_RATE,frames,noteCount}
}

export interface PCMResult{buffer:ArrayBuffer;peak:number;gain:number}
export function encodePCM16(channels:readonly Float32Array[],sampleRate:number):PCMResult{
  if(channels.length!==2||sampleRate!==WAV_SAMPLE_RATE||!channels[0].length||channels[1].length!==channels[0].length)throw new Error('Invalid WAV audio buffer.')
  const frames=channels[0].length
  // Protect the RIFF length fields, even if this encoder is called outside the bounded render plan.
  if(frames>Math.floor((0xffffffff-36)/4))throw new Error('Audio is too long.')
  let peak=0
  for(const channel of channels)for(let i=0;i<channel.length;i++){
    const value=channel[i]
    if(!Number.isFinite(value))throw new Error('The audio renderer produced invalid samples.')
    peak=Math.max(peak,Math.abs(value))
  }
  const gain=peak>.98 ? .98/peak : 1
  const bytes=frames*4
  const buffer=new ArrayBuffer(44+bytes)
  const view=new DataView(buffer)
  const four=(offset:number,value:string)=>{for(let i=0;i<4;i++)view.setUint8(offset+i,value.charCodeAt(i))}
  four(0,'RIFF');view.setUint32(4,36+bytes,true);four(8,'WAVE');four(12,'fmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,2,true)
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*4,true);view.setUint16(32,4,true);view.setUint16(34,16,true)
  four(36,'data');view.setUint32(40,bytes,true)
  let nonzero=false
  for(let i=0;i<frames;i++)for(let c=0;c<2;c++){
    const sample=Math.max(-1,Math.min(1,channels[c][i]*gain))
    const pcm=Math.round(sample*(sample<0?32768:32767))
    if(pcm!==0)nonzero=true
    view.setInt16(44+i*4+c*2,pcm,true)
  }
  if(!nonzero)throw new Error('The rendered audio is silent. Check the saved pattern and volume.')
  return {buffer,peak,gain}
}

// The original live noise buffer is randomized per session. A fixed local
// seed makes exported percussion reproducible without using live audio state.
function seededNoise(){
  let state=0x6f464642
  return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
}

export interface RenderedWav{blob:Blob;seconds:number;musicalSeconds:number;peakLimited:boolean;bars:WavBars}
export async function renderWav(draft:StudioDraft,bars:WavBars):Promise<RenderedWav>{
  const plan=buildWavPlan(draft,bars)
  if(typeof OfflineAudioContext==='undefined')throw new Error('Offline audio rendering is not available in this browser. Try a current Chrome, Edge or Firefox browser.')
  const ctx=new OfflineAudioContext(WAV_CHANNELS,plan.frames,WAV_SAMPLE_RATE)
  const studio=ctx.createGain();studio.gain.value=plan.masterVolume
  const master=ctx.createGain();master.gain.value=.35
  const compressor=ctx.createDynamicsCompressor()
  compressor.threshold.value=-12;compressor.ratio.value=6
  studio.connect(master);master.connect(compressor);compressor.connect(ctx.destination)
  let noise:AudioBuffer|undefined
  const random=seededNoise()
  for(const track of plan.tracks){
    const bus=ctx.createGain();bus.gain.value=track.volume;bus.connect(studio)
    for(const note of track.notes)scheduleVoice(ctx,bus,note.sound,note.options,note.time,
      ()=>noise??(noise=makeNoiseBuffer(ctx,random)),
      // Offline sources stop on the same timeline. Graph lifetime is local to
      // this OfflineAudioContext, not the shared realtime SampleEngine.
      ()=>{})
  }
  const audio=await ctx.startRendering()
  const encoded=encodePCM16([audio.getChannelData(0),audio.getChannelData(1)],audio.sampleRate)
  return {blob:new Blob([encoded.buffer],{type:'audio/wav'}),seconds:audio.length/audio.sampleRate,
    musicalSeconds:plan.musicalDuration,peakLimited:encoded.gain<1,bars}
}
