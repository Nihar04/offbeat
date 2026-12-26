import { MIN_AUDIBLE_COVERAGE, MIX_SECONDS, RATED_BARS, scoreRating } from './clubRating'
import type { RatingMetrics, RatingResult } from './clubRating'

export interface RatingDeckSignal { id:string|null; mixKey?:string|null; signal:number }
export interface RatingClock {
  generation:number
  running:boolean
  faults:number
  time:number
  startedAt:number
  bars:number
  lastBarEnd:number
  decks:RatingDeckSignal[]
}
export type RatingObservation={output:number;crowdEnergy:number}
export type RatingProgress={
  bars:number
  duration:number
  metrics:RatingMetrics
  qualifying:boolean
}
export type RatingUpdate=
  |{kind:'running';progress:RatingProgress}
  |{kind:'aborted';reason:string}
  |{kind:'complete';result:RatingResult}
const clamp=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0
export function emptyRatingProgress():RatingProgress{
  return {bars:0,duration:0,metrics:{continuity:0,engagement:0,distinctMixes:0},qualifying:false}
}

export class ClubRatingModel {
  private lastObserved:number
  private lastMeasured:number
  private audible=0
  private crowdSum=0
  private lastSignalAt=-Infinity
  private mixTime=new Map<string,number>()
  private bars=0
  private closed:RatingUpdate|null=null
  private id:string
  private generation:number
  private startTime:number
  private initialFaults:number
  constructor(id:string,clock:RatingClock){
    if(!clock.running||clock.bars!==0||clock.faults!==0||clock.time>clock.startedAt+.15)throw new Error('Start a fresh rated set.')
    this.id=id;this.generation=clock.generation;this.startTime=clock.startedAt;this.initialFaults=clock.faults
    this.lastMeasured=clock.startedAt;this.lastObserved=clock.time
  }
  private metrics(duration:number):RatingMetrics{
    return {continuity:duration>0?clamp(this.audible/duration):0,
      engagement:duration>0?clamp(this.crowdSum/duration):0,
      distinctMixes:Math.min(2,[...this.mixTime.values()].filter(seconds=>seconds>=MIX_SECONDS).length)}
  }
  progress():RatingProgress{
    const duration=Math.max(0,this.lastMeasured-this.startTime)
    const metrics=this.metrics(duration)
    return {bars:this.bars,duration,metrics,qualifying:metrics.continuity>=MIN_AUDIBLE_COVERAGE}
  }
  abort(reason:string):RatingUpdate{
    if(!this.closed)this.closed={kind:'aborted',reason}
    return this.closed
  }
  observe(clock:RatingClock,sample:RatingObservation):RatingUpdate{
    if(this.closed)return this.closed
    if(!clock.running||clock.generation!==this.generation||clock.faults!==this.initialFaults)
      return this.abort('Audio clock interrupted. Restart a rated set to try again.')
    if(!Number.isFinite(clock.time)||clock.time<this.lastObserved||clock.time-this.lastObserved>.35)
      return this.abort('Performance monitoring was interrupted. Restart while the game is visible.')
    this.lastObserved=clock.time
    if(clock.time<this.startTime)return {kind:'running',progress:this.progress()}
    const end=clock.bars>=RATED_BARS?clock.lastBarEnd:clock.time
    if(!Number.isFinite(end)||end<this.lastMeasured||end>clock.time+.001)
      return this.abort('Invalid playback timing. Restart the set.')
    const dt=end-this.lastMeasured
    this.lastMeasured=end
    this.bars=Math.min(RATED_BARS,clock.bars)
    const output=clamp(sample.output)
    if(output>.012)this.lastSignalAt=end
    // A short hold bridges ordinary note tails and rhythmic rests.
    // It expires without new measured output.
    const audible=end-this.lastSignalAt<=.30
    if(audible){
      this.audible+=dt
      // Cap crowd contribution at a moderate energy level; there is no
      // extra scoring benefit for forcing the audience to maximum energy.
      this.crowdSum+=dt*clamp(clamp(sample.crowdEnergy)/.55)
    }
    if(output>.012){
      const contributing=new Set(clock.decks.filter(deck=>deck.id&&clamp(deck.signal)>.012).map(deck=>deck.mixKey??deck.id!))
      for(const id of contributing)this.mixTime.set(id,(this.mixTime.get(id)??0)+dt)
    }
    const progress=this.progress()
    if(clock.bars>=RATED_BARS){
      const result:RatingResult={id:this.id,bars:RATED_BARS,duration:progress.duration,...progress.metrics}
      this.closed={kind:'complete',result}
      return this.closed
    }
    return {kind:'running',progress}
  }
}

export function provisionalScore(progress:RatingProgress){
  return scoreRating(progress.metrics)
}
