import type { WorldLocation } from '../scenes/GenesisScene'
import type { SoundFragment } from '../entities/sounds'

export const RELAY_ENTRANCE:WorldLocation={
  id:'relay-entrance',name:'Relay Transit Gate',
  description:'The south transit gate opens after Own the Night. Follow the signal beyond Genesis.',
  x:1000,y:1300,color:0x38e2c0,
}
export const RELAY_WIDTH=1600
export const RELAY_HEIGHT=1100
export const RELAY_SPAWN={x:800,y:200}
export const RELAY_RADIUS=92
export const RELAY_EXIT:WorldLocation={id:'relay-exit',name:'Return to Genesis',description:'Take the north transit gate back to Genesis.',x:800,y:88,color:0xc6ff48}
export const RELAY_CONSOLE:WorldLocation={id:'relay-console',name:'Transmission Console',description:'Combine the three aligned field signals to bring the relay back online.',x:800,y:535,color:0xffbd59}

export const RELAY_SIGNAL_IDS=['rail-knock','carrier-tone','skyline-echo'] as const
export type RelaySignalId=typeof RELAY_SIGNAL_IDS[number]
export interface RelaySignal{
  id:RelaySignalId;station:WorldLocation;sound:SoundFragment;channel:number;role:string;hint:string
}
export const RELAY_SIGNALS:readonly RelaySignal[]=[
  {
    id:'rail-knock',channel:3,role:'RHYTHM',
    station:{id:'relay-rail-knock',name:'Rail Knock',description:'Align the rhythmic pulse of the west rail platform.',x:270,y:535,color:0xffbd59},
    sound:{id:'relay-rail-knock',name:'Rail Knock',category:'snare',rarity:'rare',color:'#ffbd59',x:270,y:535,frequency:125,duration:.32,description:'Metallic percussion from the silent transit line.',knowledge:'A decaying oscillator and band-passed noise create a sharp rhythmic transient.',hint:'West rail platform.'},
    hint:'Seek the signal near the west platform. This rhythmic transient is the first part of the relay code.',
  },
  {
    id:'carrier-tone',channel:7,role:'CARRIER',
    station:{id:'relay-carrier-tone',name:'Carrier Tone',description:'Align the tonal carrier at the east transmission mast.',x:1330,y:535,color:0x38e2c0},
    sound:{id:'relay-carrier-tone',name:'Carrier Tone',category:'synth',rarity:'rare',color:'#38e2c0',x:1330,y:535,frequency:329.628,duration:1.05,description:'A detuned tonal carrier from the east mast.',knowledge:'Two detuned oscillators create a pulsing carrier with a distinct harmonic character.',hint:'East transmission mast.'},
    hint:'The sustained tonal carrier connects the rhythm to the final atmospheric signal.',
  },
  {
    id:'skyline-echo',channel:5,role:'ATMOSPHERE',
    station:{id:'relay-skyline-echo',name:'Skyline Echo',description:'Align the atmospheric echo at the southern listening deck.',x:800,y:900,color:0xb18aff},
    sound:{id:'relay-skyline-echo',name:'Skyline Echo',category:'texture',rarity:'legendary',color:'#b18aff',x:800,y:900,frequency:196,duration:1.65,description:'A lingering harmonic impression of the city skyline.',knowledge:'Layering sine waves creates a slowly evolving harmonic texture.',hint:'South listening deck.'},
    hint:'The final harmonic echo closes the transmission.',
  },
]
export const RELAY_STATIONS:readonly WorldLocation[]=[RELAY_EXIT,RELAY_CONSOLE,...RELAY_SIGNALS.map(s=>s.station)]
export const RELAY_FIXTURES=[
  {id:'west-depot',x:340,y:230,width:410,height:220,color:0xffbd59,label:'RAIL DEPOT'},
  {id:'east-mast',x:1260,y:230,width:410,height:220,color:0x38e2c0,label:'TRANSMISSION MAST'},
  {id:'relay-array',x:800,y:370,width:310,height:180,color:0xffbd59,label:'RELAY ARRAY'},
  {id:'west-warehouse',x:340,y:830,width:410,height:230,color:0x6c829d,label:'FREIGHT STORAGE'},
  {id:'east-warehouse',x:1260,y:830,width:410,height:230,color:0x6c829d,label:'MAINTENANCE'},
] as const
export function relaySignal(id:string){return RELAY_SIGNALS.find(s=>s.id===id)}
export function relaySignalAt(stationId:string){return RELAY_SIGNALS.find(s=>s.station.id===stationId)}
export function isRelaySignalId(id:string):id is RelaySignalId{return RELAY_SIGNAL_IDS.includes(id as RelaySignalId)}
export function nearestRelayStation(x:number,y:number):WorldLocation|null{
  let nearest:WorldLocation|null=null,distance=RELAY_RADIUS
  for(const station of RELAY_STATIONS){
    const d=Math.hypot(station.x-x,station.y-y)
    if(d<distance){nearest=station;distance=d}
  }
  return nearest
}
