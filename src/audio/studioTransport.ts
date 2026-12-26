import { sampleEngine } from './sampleEngine'
import { stepSampleOptions } from './studioMusic'
import type { SampleOptions } from './sampleEngine'
import type { SoundFragment } from '../game/entities/sounds'

export interface StudioTrack {
  sound: SoundFragment
  options: SampleOptions
  steps: boolean[]
  notes?: number[] // optional for legacy Phase 5A patterns
  volume: number
  muted: boolean
  solo: boolean
}
export class StudioTransport {
  private timer: ReturnType<typeof setInterval> | undefined
  private generation = 0
  private context: AudioContext | undefined
  private tracks: StudioTrack[] = []
  private buses = new Map<string, GainNode>()
  private next = 0
  private step = 0
  private queue: { time: number; step: number }[] = []
  private visibleStep = -1
  private qualificationKey: string | null = null
  private barKey: string | null = null
  private qualifiedBars = 0
  private barEnds: { time: number; key: string }[] = []
  bpm = 124
  swing = 18
  volume = 0.75
  // The console supplies a canonical key only for a qualifying, unmuted draft.
  // Changes invalidate incomplete bars; a new run starts at a full bar boundary.
  setQualification(key: string | null) {
    if (key === this.qualificationKey) return
    this.qualificationKey = key
    this.resetQualifiedBars()
  }
  private resetQualifiedBars() {
    this.qualifiedBars = 0
    this.barKey = null
    this.barEnds = []
  }
  getQualifiedProgress() {
    const ctx = this.context
    if (ctx?.state === 'running') {
      // A late scheduler can no longer guarantee uninterrupted playback.
      if (this.next < ctx.currentTime) this.resetQualifiedBars()
      while (this.barEnds.length && this.barEnds[0].time <= ctx.currentTime) {
        const ended = this.barEnds.shift()!
        if (ended.key === this.qualificationKey) this.qualifiedBars = Math.min(4,this.qualifiedBars+1)
      }
    }
    return { key:this.qualificationKey,bars:this.qualifiedBars }
  }
  setTracks(tracks: StudioTrack[]) {
    this.tracks = tracks
    this.syncMixer()
  }
  private syncMixer() {
    if (!this.context) return
    const solo = this.tracks.some(t => t.solo)
    for (const t of this.tracks) {
      let bus = this.buses.get(t.sound.id)
      if (!bus) { bus = sampleEngine.createTrack(); this.buses.set(t.sound.id, bus) }
      bus.gain.setTargetAtTime(t.muted || (solo && !t.solo) ? 0 : Math.max(0, Math.min(1, t.volume)), this.context.currentTime, 0.01)
    }
    for (const [id, bus] of this.buses) if (!this.tracks.some(t => t.sound.id === id)) bus.gain.setValueAtTime(0, this.context.currentTime)
    sampleEngine.setStudioVolume(this.volume)
  }
  async start() {
    this.stop()
    const token = this.generation
    const context = await sampleEngine.unlock()
    if (token !== this.generation) return
    this.context = context
    this.syncMixer()
    this.next = context.currentTime + 0.06
    this.step = 0
    this.timer = setInterval(() => this.tick(), 25)
    this.tick()
  }
  private tick() {
    const ctx = this.context
    if (!ctx) return
    if (ctx.state !== 'running') { this.resetQualifiedBars(); return }
    this.getQualifiedProgress()
    this.syncMixer()
    if (this.next < ctx.currentTime) {
      this.resetQualifiedBars()
      this.next = ctx.currentTime + 0.02
    }
    while (this.next < ctx.currentTime + 0.1) {
      if (this.step === 0) this.barKey = this.qualificationKey
      for (const t of this.tracks) {
        const bus = this.buses.get(t.sound.id)
        if (bus && t.steps[this.step]) {
          sampleEngine.schedule(t.sound, stepSampleOptions(t.sound, t.options, t.notes?.[this.step]), this.next, bus)
        }
      }
      this.queue.push({ time: this.next, step: this.step })
      const base = 60 / Math.max(60, Math.min(180, this.bpm)) / 4
      const swing = Math.max(0, Math.min(60, this.swing)) / 100
      this.next += base * (1 + (this.step % 2 === 0 ? swing : -swing))
      if (this.step === 15 && this.barKey && this.barKey === this.qualificationKey) {
        this.barEnds.push({time:this.next,key:this.barKey})
      }
      this.step = (this.step + 1) % 16
    }
    this.getStep()
  }
  getStep() {
    while (this.queue.length && this.context && this.queue[0].time <= this.context.currentTime) this.visibleStep = this.queue.shift()!.step
    return this.visibleStep
  }
  stop() {
    this.generation++
    if (this.timer !== undefined) clearInterval(this.timer)
    this.timer = undefined
    sampleEngine.stopStudio()
    for (const bus of this.buses.values()) bus.disconnect()
    this.buses.clear()
    this.context = undefined
    this.queue = []
    this.visibleStep = -1
    this.resetQualifiedBars()
  }
}
export const studioTransport = new StudioTransport()
