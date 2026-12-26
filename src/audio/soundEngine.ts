
class SoundEngine {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private muted = false
  private listeningLevel = 1
  private generation = 0
  private sources = new Set<OscillatorNode>()

  stopAll() {
    this.generation++
    for(const source of this.sources) {
      try { source.stop() } catch { /* ended */ }
    }
    this.sources.clear()
  }

  async unlock() {
    if (!this.context) {
      this.context = new AudioContext()

      this.master = this.context.createGain()
      this.master.gain.value = this.muted ? 0 : 0.3 * this.listeningLevel

      this.master.connect(this.context.destination)
    }

    if (this.context.state === 'suspended') {
      await this.context.resume()
    }
  }

  setListeningLevel(level: number) {
    this.listeningLevel = Number.isFinite(level) ? Math.min(1,Math.max(0,level)) : 1
    this.setMuted(this.muted)
  }

  setMuted(muted: boolean) {
    this.muted = muted

    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.3 * this.listeningLevel,
        this.context.currentTime,
        0.03,
      )
    }
  }

  private playNote(
    frequency: number,
    duration: number,
    delay = 0,
    type: OscillatorType = 'sine',
    volume = 0.25,
  ) {
    if (!this.context || !this.master) return

    const context = this.context
    const oscillator = context.createOscillator()
    const envelope = context.createGain()

    const start = context.currentTime + delay
    const end = start + duration

    oscillator.type = type
    oscillator.frequency.setValueAtTime(
      frequency,
      start,
    )

    envelope.gain.setValueAtTime(0.001, start)

    envelope.gain.exponentialRampToValueAtTime(
      volume,
      start + 0.03,
    )

    envelope.gain.exponentialRampToValueAtTime(
      0.001,
      end,
    )

    oscillator.connect(envelope)
    envelope.connect(this.master)

    this.sources.add(oscillator)
    oscillator.start(start)
    oscillator.stop(end + 0.02)

    oscillator.onended = () => {
      this.sources.delete(oscillator)
      oscillator.disconnect()
      envelope.disconnect()
    }
  }

  async playDiscovery() {
    const generation = this.generation
    await this.unlock()
    if(generation!==this.generation)return

    const notes = [261.63, 329.63, 392, 523.25]

    notes.forEach((frequency, index) => {
      this.playNote(
        frequency,
        0.65,
        index * 0.13,
        'sine',
      )
    })
  }

  async playFrequency() {
    const generation = this.generation
    await this.unlock()
    if(generation!==this.generation)return

    this.playNote(130.81, 1.8, 0, 'sine', 0.3)
    this.playNote(261.63, 1.5, 0.1, 'triangle')
    this.playNote(329.63, 1.3, 0.25, 'sine')
    this.playNote(392, 1.2, 0.4, 'sine')
    this.playNote(523.25, 1, 0.6, 'triangle')
  }

  async playReward() {
    const generation = this.generation
    await this.unlock()
    if(generation!==this.generation)return

    const notes = [
      392,
      493.88,
      587.33,
      783.99,
    ]

    notes.forEach((frequency, index) => {
      this.playNote(
        frequency,
        0.4,
        index * 0.1,
        'triangle',
      )
    })
  }
}

export const soundEngine = new SoundEngine()
