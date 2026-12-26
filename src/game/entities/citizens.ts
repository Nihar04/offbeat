
export interface Citizen {
  id: string
  locationId: string
  name: string
  role: string
  color: string
  x: number
  y: number
  dialogue: string[]
  knowledge: string
}

export const CITIZENS: Citizen[] = [
  {
    id: 'vex',
    locationId: 'frequency-lab',
    name: 'VEX',
    role: 'Frequency Architect',
    color: '#9875ff',
    x: 520,
    y: 530,

    dialogue: [
      "New frequency in town? Interesting.",
      "Most people hear music. I hear the mathematics hiding inside it.",
      "Every sound is a vibration. Change its frequency and you change its pitch.",
      "The Core was only the beginning. This entire city is waiting to become an instrument.",
    ],

    knowledge:
      'Frequency is measured in Hertz (Hz). A vibration of 440 Hz corresponds to the musical note A4.',
  },

  {
    id: 'nyx',
    locationId: 'underground',
    name: 'NYX',
    role: 'Underground Resident',
    color: '#ff4f9a',
    x: 1480,
    y: 530,

    dialogue: [
      "Oh, you're the one waking up the city?",
      "Everyone thinks DJing is about pressing play. That's adorable.",
      "A good set is a conversation with the crowd. You build tension, release it, and make people feel something.",
      "When the Underground opens, come find me. We'll make some noise.",
    ],

    knowledge:
      'BPM means beats per minute. DJs often match the tempo and align the beats of two tracks to create smooth transitions.',
  },

  {
    id: 'echo',
    locationId: 'sample-street',
    name: 'ECHO',
    role: 'Sound Collector',
    color: '#48d8ff',
    x: 520,
    y: 880,

    dialogue: [
      "Shhh. Did you hear that?",
      "The city is full of sounds nobody pays attention to.",
      "A train door, a broken fan, rain hitting metal. They're all potential instruments.",
      "Never underestimate ordinary noise. With the right processing, it can become extraordinary music.",
    ],

    knowledge:
      'Sampling means recording or reusing a portion of audio. A sample can be trimmed, pitched, filtered and rearranged into new music.',
  },
]

export function getCitizen(locationId: string) {
  return CITIZENS.find(
    (citizen) => citizen.locationId === locationId,
  )
}
