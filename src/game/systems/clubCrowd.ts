import { CLUB_FLOOR } from './clubLayout'

export type CrowdMood = 'waiting' | 'warming' | 'dancing' | 'electric' | 'cooling'
export type AudiencePose = 'idle' | 'groove' | 'dance' | 'cheer'
export interface AudienceMember {
  id: number
  x: number
  y: number
  lift: number
  color: number
  skin: number
  hair: number
  pose: AudiencePose
  intensity: number
  arm: number
}
export interface CrowdSnapshot {
  energy: number
  signal: number
  mood: CrowdMood
  engaged: number
  total: number
  running: boolean
  members: AudienceMember[]
}
export interface CrowdInput {
  // Seconds since the last visible update. Long background gaps are capped.
  dt: number
  signal: number
  running: boolean
  step: number
  bars: number
  reducedMotion?: boolean
}
const PALETTE=[0xff4f9a,0x48d8ff,0x9875ff,0xffbd59,0xc6ff48,0x8b9eff]
const SKIN=[0xe8b6a4,0x9c684c,0xffd4a7,0x704535,0xc88f6d,0xd8b4a0]
const HAIR=[0x201622,0x342138,0x503e49,0x101420,0x5b3b27,0x4c364b]
const clamp=(n:number,min=0,max=1)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):min
const approach=(from:number,to:number,dt:number,tau:number)=>from+(to-from)*(1-Math.exp(-dt/tau))

// Six columns, three staggered rows; keep the centre aisle and all station
// markers clear. These are decorative NPCs, not physics obstacles.
export const CROWD_SIZE=18
const baseMembers=Array.from({length:CROWD_SIZE},(_,i)=>{
  const col=i%6,row=Math.floor(i/6)
  const offsets=[60,132,204,380,452,524]
  return {
    id:i,x:CLUB_FLOOR.x+offsets[col]+(row%2?4:-4),
    y:CLUB_FLOOR.y+70+row*82+(col%2?5:-5),
    color:PALETTE[(i*5+row)%PALETTE.length],
    skin:SKIN[(i*7+row*2)%SKIN.length],
    hair:HAIR[(i*3+row+col)%HAIR.length],
    // Deterministic, staggered thresholds: not every guest dances at once.
    threshold:.12+((i*7)%CROWD_SIZE)/(CROWD_SIZE-1)*.53,
    phase:i*2.399963, speed:1+(i%4)*.13,
  }
})

export function moodText(mood:CrowdMood){
  switch(mood){
    case 'waiting':return 'Waiting for music'
    case 'warming':return 'Warming up'
    case 'dancing':return 'Dance floor moving'
    case 'electric':return 'Electric'
    case 'cooling':return 'Cooling down'
  }
}

export function idleCrowd():CrowdSnapshot{
  return {energy:0,signal:0,mood:'waiting',engaged:0,total:CROWD_SIZE,running:false,
    members:baseMembers.map(m=>({id:m.id,x:m.x,y:m.y,color:m.color,skin:m.skin,hair:m.hair,
      pose:'idle',intensity:0,lift:0,arm:0}))}
}

export class ClubCrowdModel {
  private energy=0
  private envelope=0
  private pulse=0
  private motion=0
  private lastBeat=''
  private sinceSignal=999
  reset(){
    this.energy=0;this.envelope=0;this.pulse=0;this.motion=0;this.lastBeat='';this.sinceSignal=999
    return idleCrowd()
  }
  update(input:CrowdInput):CrowdSnapshot{
    const dt=clamp(input.dt,0,.15)
    // Only an actual running DJ set and measured post-mute RMS can
    // energize the crowd. A moving UI playhead alone is not enough.
    const raw=input.running?clamp(input.signal):0
    const aboveNoise=raw>.012
    this.sinceSignal=aboveNoise?0:Math.min(999,this.sinceSignal+dt)
    this.envelope=input.running?Math.max(raw,this.envelope*Math.exp(-dt/.48)):0
    const target=input.running&&this.sinceSignal<1.1
      ?clamp(1-Math.exp(-Math.max(0,this.envelope-.012)*9))
      :0
    this.energy=approach(this.energy,target,dt,target>this.energy?2.0:1.55)
    if(target===0&&this.energy<.005)this.energy=0

    // Beat accent follows an elapsed transport quarter-note and real
    // recent sound. Never animate a new beat on a silent clock.
    this.pulse*=Math.exp(-dt/.14)
    if(input.running&&Number.isInteger(input.step)&&input.step>=0&&input.step<16&&input.step%4===0){
      const beat=input.bars+':'+input.step
      if(beat!==this.lastBeat){
        this.lastBeat=beat
        if(this.envelope>.022&&this.sinceSignal<.45)this.pulse=clamp(this.envelope*4)
      }
    }
    if(!input.running)this.lastBeat=''
    this.motion=(this.motion+dt*5.2)%(Math.PI*200)
    const quiet=!input.running||this.sinceSignal>=1.1
    const mood:CrowdMood=quiet?(this.energy>.10?'cooling':'waiting')
      :this.energy>=.74?'electric':this.energy>=.40?'dancing':this.energy>=.10?'warming':'waiting'
    const members:AudienceMember[]=baseMembers.map(m=>{
      const intensity=clamp((this.energy-m.threshold)/.34)
      const pose:AudiencePose=intensity>=.85?'cheer':intensity>=.48?'dance':intensity>0?'groove':'idle'
      const sway=input.reducedMotion?0:Math.sin(this.motion*m.speed+m.phase)
      const bounce=input.reducedMotion?0:Math.abs(Math.cos(this.motion*m.speed*.8+m.phase))
      const accent=input.reducedMotion?0:this.pulse*intensity
      return {
        id:m.id,color:m.color,skin:m.skin,hair:m.hair,pose,intensity,
        x:m.x+sway*intensity*9,
        y:m.y+Math.sin(this.motion*.5+m.phase)*(input.reducedMotion?0:intensity*5),
        lift:bounce*intensity*6+accent*5,
        arm:pose==='cheer'?.9:pose==='dance'?.55:pose==='groove'?.25:0,
      }
    })
    return {energy:this.energy,signal:this.envelope,mood,engaged:members.filter(m=>m.pose!=='idle').length,
      total:CROWD_SIZE,running:input.running,members}
  }
}
