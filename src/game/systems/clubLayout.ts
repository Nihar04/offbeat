import type { WorldLocation } from '../scenes/GenesisScene'
import { STUDIO_MISSION_ID } from './studioMission'

export const CLUB_ENTRANCE: WorldLocation = {
  id: 'club-entrance', name: 'Underground Entrance',
  description: 'The venue opens after Make Your Frequency. Bring your saved compositions.',
  x: 1800, y: 535, color: 0xff4f9a,
}

export function canEnterUnderground(completed: readonly string[]) {
  return completed.includes(STUDIO_MISSION_ID)
}

export const CLUB_WIDTH = 1100
export const CLUB_HEIGHT = 780
export const CLUB_SPAWN = { x: 550, y: 635 }
export const CLUB_FLOOR = { x: 258, y: 292, width: 584, height: 302 }

type Fixture = { id:string; label:string; x:number; y:number; width:number; height:number; color:number }
export const CLUB_FIXTURES: Fixture[] = [
  {id:'deck', label:'DJ BOOTH', x:550,y:136,width:300,height:132,color:0xff4f9a},
  {id:'speaker-l',label:'L',x:299,y:150,width:92,height:130,color:0x48d8ff},
  {id:'speaker-r',label:'R',x:801,y:150,width:92,height:130,color:0x48d8ff},
  {id:'lounge-l',label:'LOUNGE',x:116,y:396,width:144,height:200,color:0x9875ff},
  {id:'lounge-r',label:'LOUNGE',x:984,y:396,width:144,height:200,color:0x9875ff},
  {id:'check-in',label:'CHECK-IN',x:210,y:665,width:200,height:90,color:0xffbd59},
  {id:'rack',label:'AMP RACK',x:890,y:665,width:190,height:90,color:0x48d8ff},
]
export const CLUB_STATIONS: WorldLocation[] = [
  {id:'club-dj', name:'DJ Booth',description:'Practice a mix or play a 12-bar rated DJ set.',x:550,y:246,color:0xff4f9a},
  {id:'club-floor',name:'Dance Floor',description:'Meet the audience. Their movement changes with the actual music.',x:550,y:443,color:0x9875ff},
  {id:'club-check-in',name:'Check-in',description:'Meet the venue host, check in for Mission 005 and claim your headliner reward.',x:210,y:584,color:0xffbd59},
  {id:'club-exit',name:'Return to Genesis',description:'Leave the club and return to the city.',x:550,y:725,color:0xc6ff48},
]
export const CLUB_INTERACTION_RADIUS = 80
