import type { SoundFragment } from '../game/entities/sounds'
import type { SampleOptions } from './sampleEngine'

export function voiceDuration(sound:SoundFragment,settings:SampleOptions){
  return Math.max(0.04,Math.min(4,sound.duration*settings.duration))
}

export function makeNoiseBuffer(ctx:BaseAudioContext,random:()=>number=Math.random){
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*4),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  return buffer
}

// Both live preview and offline export use the same original OFFBEAT voices.
// Source ownership and noise-buffer lifetime belong to the caller.
export function scheduleVoice(
  ctx:BaseAudioContext,destination:AudioNode,sound:SoundFragment,settings:SampleOptions,time:number,
  getNoiseBuffer:()=>AudioBuffer,
  trackSource:(source:AudioScheduledSourceNode,cleanup:()=>void)=>void,
){
    const now = Math.max(ctx.currentTime, time)

    const duration = voiceDuration(sound,settings)

    const pitchRatio =
      Math.pow(2, settings.pitch / 12)

    const frequency =
      sound.frequency * pitchRatio

    const filter = ctx.createBiquadFilter()

    filter.type = 'lowpass'

    filter.frequency.value = Math.max(
      80,
      Math.min(
        ctx.sampleRate / 2 - 100,
        settings.cutoff,
      ),
    )

    filter.Q.value = 0.7

    filter.connect(destination)

    let remaining = 0

    function releaseFilter() {
      remaining -= 1

      if (remaining === 0) {
        filter.disconnect()
      }
    }

    const oscillator = (
      type: OscillatorType,
      startFrequency: number,
      endFrequency: number,
      volume: number,
      attack = 0.005,
      detune = 0,
    ) => {
      const source = ctx.createOscillator()
      const gain = ctx.createGain()

      source.type = type
      source.detune.value = detune

      source.frequency.setValueAtTime(
        Math.max(20, startFrequency),
        now,
      )

      source.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFrequency),
        now + duration,
      )

      gain.gain.setValueAtTime(0.0001, now)

      gain.gain.linearRampToValueAtTime(
        volume,
        now + Math.min(attack, duration / 3),
      )

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration,
      )

      source.connect(gain)
      gain.connect(filter)

      remaining += 1

      trackSource(source, () => {
        gain.disconnect()
        releaseFilter()
      })

      source.start(now)
      source.stop(now + duration + 0.02)
    }

    const noise = (
      type: BiquadFilterType,
      noiseFrequency: number,
      volume: number,
    ) => {
      const buffer = getNoiseBuffer()

      const source = ctx.createBufferSource()
      const noiseFilter = ctx.createBiquadFilter()
      const gain = ctx.createGain()

      source.buffer = buffer

      noiseFilter.type = type

      noiseFilter.frequency.value = Math.min(
        ctx.sampleRate / 2 - 100,
        Math.max(80, noiseFrequency),
      )

      gain.gain.setValueAtTime(
        0.0001,
        now,
      )

      gain.gain.linearRampToValueAtTime(
        volume,
        now + 0.005,
      )

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration,
      )

      source.connect(noiseFilter)
      noiseFilter.connect(gain)
      gain.connect(filter)

      remaining += 1

      trackSource(source, () => {
        noiseFilter.disconnect()
        gain.disconnect()
        releaseFilter()
      })

      source.start(now)
      source.stop(now + duration)
    }

    switch (sound.category) {
      case 'kick':
        oscillator(
          'sine',
          frequency * 3.5,
          frequency * 0.75,
          0.85,
        )
        break

      case 'hat':
        noise(
          'highpass',
          frequency,
          0.45,
        )
        break

      case 'snare':
        oscillator(
          'triangle',
          frequency * 1.4,
          frequency,
          0.35,
        )

        noise('bandpass', 2200, 0.65)
        break

      case 'bass':
        oscillator(
          'sine',
          frequency,
          frequency,
          0.65,
          0.02,
        )

        oscillator(
          'triangle',
          frequency * 2,
          frequency * 2,
          0.15,
        )
        break

      case 'synth':
        oscillator(
          'sawtooth',
          frequency,
          frequency,
          0.18,
          0.06,
          -7,
        )

        oscillator(
          'sawtooth',
          frequency,
          frequency,
          0.18,
          0.06,
          7,
        )
        break

      case 'texture':
        oscillator(
          'sine',
          frequency,
          frequency,
          0.25,
          0.2,
        )

        oscillator(
          'sine',
          frequency * 1.5,
          frequency * 1.5,
          0.18,
          0.3,
        )

        oscillator(
          'sine',
          frequency * 2,
          frequency * 2,
          0.12,
          0.4,
        )

        oscillator(
          'sine',
          frequency * 3,
          frequency * 3,
          0.07,
          0.5,
        )
        break
    }
}
