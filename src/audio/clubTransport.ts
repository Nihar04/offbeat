import { sampleEngine } from './sampleEngine'
import { stepSampleOptions } from './studioMusic'
import { readStudioSignal } from './studioSignal'
import type { RatingClock } from '../game/systems/clubRatingModel'
import type { StudioTrack } from './studioTransport'

export type Deck = 'a' | 'b'
export const DECKS: readonly Deck[] = ['a','b']
export interface DeckPlan {
  id: string
  name: string
  bpm: number
  swing: number
  volume: number
  tracks: StudioTrack[]
}
export interface DeckControls {
  trim: number
  filter: number // 0 = dark/low-pass; 1 = open
  cut: boolean
}
export interface ClubControls {
  bpm: number
  swing: number
  master: number
  crossfade: number // -1 = A, 0 = A+B, 1 = B
  decks: Record<Deck,DeckControls>
}
export interface ClubFrame {
  step: number
  bars: number
  active: Record<Deck,string|null>
  queued: Record<Deck,string|null>
  running: boolean
}
export const freshDeckControls = ():DeckControls=>({trim:1,filter:1,cut:false})
export function initialClubControls(bpm=124,swing=18):ClubControls {
  return {bpm,swing,master:1,crossfade:-1,decks:{a:freshDeckControls(),b:freshDeckControls()}}
}
function clamp(v:number,min:number,max:number,fallback:number) {
  return Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
}
export function normalizeClubControls(c:ClubControls):ClubControls {
  const deck=(v:DeckControls):DeckControls=>({trim:clamp(v.trim,0,1,1),filter:clamp(v.filter,0,1,1),cut:!!v.cut})
  return {bpm:clamp(c.bpm,60,180,124),swing:clamp(c.swing,0,60,18),master:clamp(c.master,0,1,1),
    crossfade:clamp(c.crossfade,-1,1,-1),decks:{a:deck(c.decks.a),b:deck(c.decks.b)}}
}
export function crossfadeGains(value:number) {
  const p=(clamp(value,-1,1,-1)+1)/2
  return {a:p===1?0:Math.cos(p*Math.PI/2),b:p===0?0:Math.sin(p*Math.PI/2)}
}
export function filterFrequency(value:number,sampleRate=48000) {
  const top=Math.min(20000,sampleRate/2-100)
  return Math.min(top,200*Math.pow(top/200,clamp(value,0,1,1)))
}
// Compare audible arrangements, not filenames or duplicate project IDs.
// Live mixer gains/tempo do not fabricate a new musical arrangement.
export function ratingMixKey(plan:DeckPlan){
  const solo=plan.tracks.some(t=>t.solo)
  return JSON.stringify(plan.tracks.filter(t=>t.volume>0&&!t.muted&&(!solo||t.solo)&&t.steps.some(Boolean))
    .sort((a,b)=>a.sound.id.localeCompare(b.sound.id))
    .map(t=>({sound:t.sound.id,options:[t.options.pitch,t.options.cutoff,t.options.duration],
      steps:t.steps,notes:t.steps.map((on,i)=>on?(t.notes?.[i]??0):0)})))
}
function copyPlan(plan:DeckPlan):DeckPlan {
  return {...plan,tracks:plan.tracks.map(t=>({...t,options:{...t.options},steps:[...t.steps],...(t.notes?{notes:[...t.notes]}:{})}))}
}
type PlanGraph = {plan:DeckPlan;gate:GainNode;tracks:Map<string,GainNode>}
type DeckGraph = {trim:GainNode;filter:BiquadFilterNode;fader:GainNode;analyser:AnalyserNode;samples:Uint8Array<ArrayBuffer>;current:PlanGraph|null}
type Cue = {plan:DeckPlan}
type AudibleChange = {time:number;side:Deck;id:string;mixKey:string}

export class ClubTransport {
  private generation=0
  private starting=false
  private context:AudioContext|undefined
  private timer:ReturnType<typeof setInterval>|undefined
  private output:GainNode|undefined
  private graph:Partial<Record<Deck,DeckGraph>>={}
  private pending:Partial<Record<Deck,Cue>>={}
  private changes:AudibleChange[]=[]
  private retired:{time:number;graph:PlanGraph}[]=[]
  private visible:Record<Deck,string|null>={a:null,b:null}
  private visibleMix:Record<Deck,string|null>={a:null,b:null}
  private playhead:{time:number;step:number}[]=[]
  private barEnds:number[]=[]
  private currentStep=-1
  private completedBars=0
  private next=0
  private step=0
  private barValid=false
  private startedAt=0
  private lastBarEnd=0
  private faults=0
  private controls=initialClubControls()

  // Start only from an explicit user gesture. The Crib transport is stopped
  // by WorldPage before opening this booth, and is never used by this mixer.
  async start(a:DeckPlan,b:DeckPlan|null,controls:ClubControls) {
    this.stop()
    const token=this.generation
    this.starting=true
    this.controls=normalizeClubControls(controls)
    try {
      const ctx=await sampleEngine.unlock()
      if(token!==this.generation)return false
      if(ctx.state!=='running')throw new Error('Audio is not running. Try Play again.')
      this.context=ctx
      this.output=sampleEngine.createPerformanceBus()
      this.output.gain.value=this.controls.master
      for(const side of DECKS){
        const trim=ctx.createGain()
        const filter=ctx.createBiquadFilter()
        filter.type='lowpass'
        filter.Q.value=.7
        const fader=ctx.createGain()
        const analyser=ctx.createAnalyser()
        analyser.fftSize=512
        trim.connect(filter);filter.connect(fader);fader.connect(analyser);analyser.connect(this.output)
        this.graph[side]={trim,filter,fader,analyser,samples:new Uint8Array(512),current:null}
      }
      this.applyControls(true)
      // Snapshots are independent of the saved library and each other.
      this.install('a',copyPlan(a),ctx.currentTime)
      if(b)this.install('b',copyPlan(b),ctx.currentTime)
      this.visible={a:a.id,b:b?.id??null}
      this.visibleMix={a:ratingMixKey(a),b:b?ratingMixKey(b):null}
      this.next=ctx.currentTime+.08
      this.startedAt=this.next
      this.step=0
      this.starting=false
      this.timer=setInterval(()=>this.tick(),25)
      this.tick()
      return true
    }catch(e){
      if(token===this.generation){this.stop();throw e}
      return false
    }
  }

  updateControls(controls:ClubControls) {
    this.controls=normalizeClubControls(controls)
    this.applyControls(false)
  }
  private applyControls(immediate:boolean) {
    const ctx=this.context
    if(!ctx||!this.output)return
    const apply=(param:AudioParam,value:number)=>{
      if(immediate)param.value=value
      else param.setTargetAtTime(value,ctx.currentTime,.015)
    }
    const c=this.controls,gains=crossfadeGains(c.crossfade)
    apply(this.output.gain,c.master)
    for(const side of DECKS){
      const g=this.graph[side]
      if(!g)continue
      apply(g.trim.gain,c.decks[side].cut?0:c.decks[side].trim)
      apply(g.filter.frequency,filterFrequency(c.decks[side].filter,ctx.sampleRate))
      apply(g.fader.gain,gains[side])
    }
  }

  // Queue a replacement at the next not-yet-scheduled downbeat.
  // Repeated cues before that boundary replace the pending cue.
  cue(side:Deck,plan:DeckPlan) {
    if(!this.context||this.starting)return false
    this.pending[side]={plan:copyPlan(plan)}
    return true
  }

  private install(side:Deck,plan:DeckPlan,time:number) {
    const ctx=this.context!,deck=this.graph[side]!
    const previous=deck.current
    if(previous){
      // Retire on the actual audio boundary, not early when the
      // lookahead scheduler prepares that boundary.
      previous.gate.gain.setTargetAtTime(0,time,.008)
      this.retired.push({time:time+.1,graph:previous})
    }
    const gate=ctx.createGain()
    gate.gain.value=plan.volume
    gate.connect(deck.trim)
    const tracks=new Map<string,GainNode>()
    const solo=plan.tracks.some(t=>t.solo)
    for(const t of plan.tracks){
      const bus=ctx.createGain()
      bus.gain.value=t.muted||(solo&&!t.solo)?0:t.volume
      bus.connect(gate)
      tracks.set(t.sound.id,bus)
    }
    deck.current={plan,gate,tracks}
  }
  private disconnectPlan(graph:PlanGraph){
    for(const track of graph.tracks.values())track.disconnect()
    graph.gate.disconnect()
    graph.tracks.clear()
  }
  private pollClock(){
    const ctx=this.context
    if(!ctx)return
    const now=ctx.currentTime
    while(this.playhead.length&&this.playhead[0].time<=now)this.currentStep=this.playhead.shift()!.step
    while(this.barEnds.length&&this.barEnds[0]<=now){this.lastBarEnd=this.barEnds.shift()!;this.completedBars++}
    while(this.changes.length&&this.changes[0].time<=now){
      const change=this.changes.shift()!
      this.visible[change.side]=change.id
      this.visibleMix[change.side]=change.mixKey
    }
    while(this.retired.length&&this.retired[0].time<=now)this.disconnectPlan(this.retired.shift()!.graph)
  }
  private tick(){
    const ctx=this.context
    if(!ctx)return
    if(ctx.state!=='running'){this.barValid=false;this.faults++;return}
    this.pollClock()
    if(this.next<ctx.currentTime){
      // Do not attempt to burst-schedule missed notes after a suspended tab.
      this.barValid=false
      this.faults++
      this.next=ctx.currentTime+.02
    }
    while(this.next<ctx.currentTime+.1){
      if(this.step===0){
        this.barValid=true
        for(const side of DECKS){
          const cue=this.pending[side]
          if(cue){
            delete this.pending[side]
            this.install(side,cue.plan,this.next)
            this.changes.push({time:this.next,side,id:cue.plan.id,mixKey:ratingMixKey(cue.plan)})
          }
        }
      }
      for(const side of DECKS){
        const graph=this.graph[side]?.current
        if(!graph)continue
        for(const t of graph.plan.tracks){
          const bus=graph.tracks.get(t.sound.id)
          // Cut/filter/fader remain live, but permanently muted saved
          // channels need not allocate audio sources.
          if(bus&&bus.gain.value>0&&t.steps[this.step]){
            sampleEngine.schedule(t.sound,stepSampleOptions(t.sound,t.options,t.notes?.[this.step]),this.next,bus)
          }
        }
      }
      this.playhead.push({time:this.next,step:this.step})
      const interval=60/this.controls.bpm/4
      this.next+=interval*(1+(this.step%2===0?1:-1)*this.controls.swing/100)
      if(this.step===15&&this.barValid)this.barEnds.push(this.next)
      this.step=(this.step+1)%16
    }
  }
  getFrame():ClubFrame {
    this.pollClock()
    const queued:Record<Deck,string|null>={a:null,b:null}
    for(const change of this.changes)queued[change.side]=change.id
    for(const side of DECKS)if(this.pending[side])queued[side]=this.pending[side]!.plan.id
    return {step:this.currentStep,bars:this.completedBars,active:{...this.visible},queued,running:this.context?.state==='running'}
  }
  // Read actual per-deck post-fader audio for variety scoring while the
  // scene separately measures the final (globally muted) output.
  getRatingClock():RatingClock {
    this.pollClock()
    const ctx=this.context
    const running=ctx?.state==='running'
    return {generation:this.generation,running,faults:this.faults,time:ctx?.currentTime??0,
      startedAt:this.startedAt,bars:this.completedBars,lastBarEnd:this.lastBarEnd,
      decks:DECKS.map(side=>{
        const deck=this.graph[side]
        return {id:this.visible[side],mixKey:this.visibleMix[side],signal:running&&deck?readStudioSignal(deck.analyser,deck.samples):0}
      })}
  }
  stop(){
    const wasActive=!!this.context||this.starting
    this.generation++
    this.starting=false
    if(this.timer!==undefined)clearInterval(this.timer)
    this.timer=undefined
    if(wasActive)sampleEngine.stopStudio()
    for(const side of DECKS){
      const deck=this.graph[side]
      if(!deck)continue
      if(deck.current)this.disconnectPlan(deck.current)
      deck.trim.disconnect();deck.filter.disconnect();deck.fader.disconnect();deck.analyser.disconnect()
    }
    for(const item of this.retired)this.disconnectPlan(item.graph)
    this.output?.disconnect()
    this.output=undefined;this.context=undefined;this.graph={};this.pending={};this.retired=[];this.changes=[]
    this.visible={a:null,b:null};this.visibleMix={a:null,b:null};this.playhead=[];this.barEnds=[];this.currentStep=-1;this.completedBars=0
    this.barValid=false;this.next=0;this.step=0;this.startedAt=0;this.lastBarEnd=0;this.faults=0
  }
}
export const clubTransport=new ClubTransport()
