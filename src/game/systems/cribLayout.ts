import type { WorldLocation } from '../scenes/GenesisScene'

export const CRIB_WIDTH = 900
export const CRIB_HEIGHT = 640
export const CRIB_SPAWN = { x: 450, y: 480 }

type Equipment = {
  x: number
  y: number
  width: number
  height: number
  color: number
  label: string
  station?: WorldLocation
}

export const CRIB_EQUIPMENT: Equipment[] = [
  { x: 450, y: 105, width: 280, height: 106, color: 0xc6ff48, label: 'FREQUENCY CONSOLE',
    station: { id: 'crib-console', name: 'Frequency Console', description: 'Compose with your captured sounds.', x: 450, y: 193, color: 0xc6ff48 } },
  { x: 160, y: 105, width: 96, height: 106, color: 0x9875ff, label: 'MONITOR L' },
  { x: 740, y: 105, width: 96, height: 106, color: 0x9875ff, label: 'MONITOR R' },
  { x: 122, y: 300, width: 156, height: 106, color: 0x48d8ff, label: 'SOUNDVAULT',
    station: { id: 'crib-vault', name: 'SoundVault Terminal', description: 'Preview and mutate your collected sounds.', x: 242, y: 300, color: 0x48d8ff } },
  { x: 778, y: 300, width: 156, height: 106, color: 0xff4f9a, label: 'LIVE PADS',
    station: { id: 'crib-pads', name: 'Live Pads', description: 'Play your captured sounds live.', x: 658, y: 300, color: 0xff4f9a } },
  { x: 735, y: 492, width: 220, height: 82, color: 0xffbd59, label: 'SYNTH STATION',
    station: { id: 'crib-synth', name: 'Synth Station', description: 'Perform melodies with your captured instruments.', x: 735, y: 416, color: 0xffbd59 } },
  { x: 150, y: 495, width: 180, height: 80, color: 0x9875ff, label: 'LOUNGE' },
]

export const CRIB_EXIT: WorldLocation = {
  id: 'crib-exit', name: 'Return to Genesis',
  description: 'Leave the studio and return to the city.',
  x: 450, y: 570, color: 0xc6ff48,
}

export const CRIB_STATIONS = [
  ...CRIB_EQUIPMENT.flatMap(item => item.station ? [item.station] : []),
  CRIB_EXIT,
]

export function cribColor(color: number) {
  return '#' + color.toString(16).padStart(6, '0')
}
