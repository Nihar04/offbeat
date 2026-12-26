
export type SoundCategory =
  | 'kick'
  | 'hat'
  | 'snare'
  | 'bass'
  | 'synth'
  | 'texture'

export type SoundRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'legendary'

export interface SoundFragment {
  id: string
  name: string
  category: SoundCategory
  rarity: SoundRarity
  color: string
  x: number
  y: number
  frequency: number
  duration: number
  description: string
  knowledge: string
  hint: string
}

export const RARITY_COLORS: Record<
  SoundRarity,
  string
> = {
  common: '#a5a5b5',
  uncommon: '#c6ff48',
  rare: '#48d8ff',
  legendary: '#ffbd59',
}

export const SOUND_FRAGMENTS: SoundFragment[] = [
  {
    id: 'metro-heartbeat',
    name: 'Metro Heartbeat',
    category: 'kick',
    rarity: 'common',
    color: '#9875ff',
    x: 1000,
    y: 1150,
    frequency: 55,
    duration: 0.45,
    description:
      'The mechanical heartbeat of an abandoned transit system.',
    knowledge:
      'A synthesized kick drum uses a rapidly descending pitch and a short amplitude envelope.',
    hint:
      'Search the southern arrival zone.',
  },

  {
    id: 'static-bloom',
    name: 'Static Bloom',
    category: 'hat',
    rarity: 'uncommon',
    color: '#c6ff48',
    x: 300,
    y: 700,
    frequency: 8500,
    duration: 0.16,
    description:
      'Electrical interference transformed into metallic percussion.',
    knowledge:
      'High-pass filtering removes low frequencies from noise, creating a bright hi-hat texture.',
    hint:
      'Follow the western main road.',
  },

  {
    id: 'neon-fracture',
    name: 'Neon Fracture',
    category: 'snare',
    rarity: 'common',
    color: '#ff4f9a',
    x: 1700,
    y: 700,
    frequency: 180,
    duration: 0.24,
    description:
      'A broken neon circuit with an unexpectedly sharp rhythm.',
    knowledge:
      'Electronic snares often combine a tonal oscillator with a short burst of filtered noise.',
    hint:
      'Explore the eastern main road.',
  },

  {
    id: 'subterranean',
    name: 'Subterranean',
    category: 'bass',
    rarity: 'rare',
    color: '#48d8ff',
    x: 1000,
    y: 350,
    frequency: 65.406,
    duration: 0.8,
    description:
      'A low-frequency vibration buried beneath Genesis.',
    knowledge:
      'Sub-bass occupies the lowest audible frequency range and is often felt as much as heard.',
    hint:
      'Travel north of the Frequency Core.',
  },

  {
    id: 'ghost-signal',
    name: 'Ghost Signal',
    category: 'synth',
    rarity: 'rare',
    color: '#b68cff',
    x: 650,
    y: 700,
    frequency: 261.626,
    duration: 0.9,
    description:
      'A mysterious transmission from an unknown oscillator.',
    knowledge:
      'Detuning oscillators slightly apart creates beating and a wider, richer synthesizer sound.',
    hint:
      'Investigate the road west of the central plaza.',
  },

  {
    id: 'genesis-echo',
    name: 'Genesis Echo',
    category: 'texture',
    rarity: 'legendary',
    color: '#ffbd59',
    x: 1000,
    y: 120,
    frequency: 130.813,
    duration: 1.8,
    description:
      'A harmonic memory left behind by the original architects of Genesis.',
    knowledge:
      'Layering frequencies at harmonic intervals creates complex tones from simple sine waves.',
    hint:
      'Find the northernmost signal in Genesis.',
  },
]

export function getSoundFragment(id: string) {
  return SOUND_FRAGMENTS.find(
    (sound) => sound.id === id,
  )
}
