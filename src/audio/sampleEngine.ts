import { scheduleVoice, makeNoiseBuffer } from './soundVoice'

import type {
  SoundFragment,
} from '../game/entities/sounds'

export interface SampleOptions {
  pitch: number
  cutoff: number
  duration: number
}

export const DEFAULT_SAMPLE_OPTIONS: SampleOptions = {
  pitch: 0,
  cutoff: 18000,
  duration: 1,
}

class SampleEngine {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private muted = false
  private listeningLevel = 1
  private listeningGain: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private generation = 0
  private studioSources = new Set<AudioScheduledSourceNode>()
  private studioMaster: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private outputAnalyser: AnalyserNode | null = null

  private activeSources =
    new Set<AudioScheduledSourceNode>()

  private async initialize() {
    if (!this.context) {
      this.context = new AudioContext()

      this.master = this.context.createGain()

      this.master.gain.value =
        this.muted ? 0 : 0.35

      const compressor =
        this.context.createDynamicsCompressor()

      compressor.threshold.value = -12
      compressor.ratio.value = 6

      this.studioMaster = this.context.createGain()
      this.studioMaster.gain.value = 0.75
      this.analyser = this.context.createAnalyser()
      this.analyser.fftSize = 1024
      this.studioMaster.connect(this.analyser)
      this.analyser.connect(this.master)
      this.master.connect(compressor)

      this.outputAnalyser = this.context.createAnalyser()
      this.outputAnalyser.fftSize = 512
      this.outputAnalyser.smoothingTimeConstant = 0.82
      compressor.connect(this.outputAnalyser)
      this.listeningGain = this.context.createGain()
      this.listeningGain.gain.value = this.listeningLevel
      this.outputAnalyser.connect(this.listeningGain)
      this.listeningGain.connect(this.context.destination)
    }

    if (this.context.state === 'suspended') {
      await this.context.resume()
    }

    return this.context
  }

  setListeningLevel(level: number) {
    this.listeningLevel = Number.isFinite(level) ? Math.min(1,Math.max(0,level)) : 1
    if (this.listeningGain && this.context) {
      this.listeningGain.gain.setTargetAtTime(this.listeningLevel,this.context.currentTime,0.025)
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted

    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.35,
        this.context.currentTime,
        0.02,
      )
    }
  }

  async unlock() { return this.initialize() }

  getAnalyser() { return this.analyser }

  getOutputAnalyser() { return this.outputAnalyser }

  createTrack() {
    if (!this.context || !this.studioMaster) throw new Error("Audio not initialized")
    const gain = this.context.createGain()
    gain.gain.value = 0.5
    gain.connect(this.studioMaster)
    return gain
  }

  // The DJ mixer has its own master gain. Bypass the Crib master
  // (which might still hold its last mix setting), but keep global mute,
  // the output compressor, and the actual post-mute output analyser.
  createPerformanceBus() {
    if (!this.context || !this.master) throw new Error('Audio not initialized')
    const gain = this.context.createGain()
    gain.gain.value = 1
    gain.connect(this.master)
    return gain
  }

  setStudioVolume(value: number) {
    if (this.context && this.studioMaster) this.studioMaster.gain.setTargetAtTime(Math.max(0, Math.min(1, value)), this.context.currentTime, 0.01)
  }

  stopStudio() {
    for (const source of this.studioSources) { try { source.stop() } catch { /* ended */ } }
    this.studioSources.clear()
  }

  stopAll() {
    this.generation++
    this.stopStudio()
    for (const source of this.activeSources) {
      try {
        source.stop()
      } catch {
        // Source may already have ended.
      }
    }

    this.activeSources.clear()
  }

  private track(
    source: AudioScheduledSourceNode,
    cleanup: () => void,
    studio: boolean,
  ) {
    this.activeSources.add(source)
    if (studio) this.studioSources.add(source)

    source.onended = () => {
      this.activeSources.delete(source)
      this.studioSources.delete(source)
      source.disconnect()
      cleanup()
    }
  }

  async play(
    sound: SoundFragment,
    options: Partial<SampleOptions> = {},
  ) {
    const generation = this.generation
    const ctx = await this.initialize()
    if (generation !== this.generation || !this.master) return
    this.schedule(sound, options, ctx.currentTime + 0.01)
  }

  schedule(sound: SoundFragment, options: Partial<SampleOptions>, time: number, track?: GainNode) {
    const ctx = this.context
    if (!ctx || !this.master) return

    const settings = {
      ...DEFAULT_SAMPLE_OPTIONS,
      ...options,
    }

    scheduleVoice(ctx,track??this.master,sound,settings,time,()=>{
      if(!this.noiseBuffer)this.noiseBuffer=makeNoiseBuffer(ctx)
      return this.noiseBuffer
    },(source,cleanup)=>this.track(source,cleanup,Boolean(track)))
  }
}

export const sampleEngine = new SampleEngine()
