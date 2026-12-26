import type { SoundFragment } from '../game/entities/sounds'
import type { SampleOptions } from './sampleEngine'

const NOTE_NAMES = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
export const NOTE_OFFSETS = Array.from({ length: 25 }, (_, i) => i - 12)

export function isMelodic(sound: SoundFragment) {
  return sound.category === 'bass' || sound.category === 'synth' || sound.category === 'texture'
}

export function normalizeNote(value: number | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(-12, Math.min(12, Math.round(value))) : 0
}

// A semitone offset is relative to the stored (already mutated) instrument pitch.
export function stepSampleOptions(sound: SoundFragment, options: SampleOptions, offset?: number): SampleOptions {
  return { ...options, pitch: options.pitch + (isMelodic(sound) ? normalizeNote(offset) : 0) }
}

export function noteName(sound: SoundFragment, options: SampleOptions, offset = 0) {
  const midi = Math.round(69 + 12 * Math.log2(sound.frequency / 440) + options.pitch + offset)
  return NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1)
}

export function blankNotes() {
  return Array<number>(16).fill(0)
}
