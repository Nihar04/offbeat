export interface PlayerPosition { x: number; y: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type WorldArea = 'genesis' | 'crib' | 'club' | 'relay'
export const touchMovement: Record<Direction, boolean>={up:false,down:false,left:false,right:false}
export function resetTouchMovement(){
  touchMovement.up=false;touchMovement.down=false;touchMovement.left=false;touchMovement.right=false
}
export const worldEvents=new EventTarget()
export const worldInput={area:'genesis' as WorldArea,transitioning:false,dialogueOpen:false}
let suspended=false
export function suspendWorldInput(value:boolean){suspended=value;if(value)resetTouchMovement()}
export function worldControlsBlocked(area:WorldArea){
  return suspended||worldInput.dialogueOpen||worldInput.transitioning||worldInput.area!==area
    ||(typeof document!=='undefined'&&document.hidden)
}
// Keep browser-native keys usable in dialogs, fields, buttons, links and
// disclosures. The game accepts the body or explicit game-view focus.
export function canUseWorldKeyboard(target?:EventTarget|null){
  if(typeof document==='undefined')return true
  const element=target??document.activeElement
  return element===document.body||element===document.documentElement||
    (element instanceof Element&&Boolean(element.closest('.game-canvas')))
}
export function focusGameView(){
  if(typeof window==='undefined')return
  window.requestAnimationFrame(()=>{
    if(!worldInput.dialogueOpen&&!worldInput.transitioning&&!document.querySelector('dialog[open]'))
      document.querySelector<HTMLElement>('.game-canvas')?.focus({preventScroll:true})
  })
}

const positionEvents:Record<WorldArea,string>={
  genesis:'player-position',crib:'crib-position',club:'club-position',relay:'relay-position',
}
const snapshots:Partial<Record<WorldArea,PlayerPosition>>={}
export function clearPositionSnapshots(){
  for(const area of Object.keys(snapshots) as WorldArea[])delete snapshots[area]
}
export function lastPublishedPosition(area:WorldArea){return snapshots[area]??null}
// Keep original 80ms scene publication cadence while suppressing exact
// duplicate idle positions. Force spawn/wake notifications for remounted HUDs.
function publishAreaPosition(area:WorldArea,x:number,y:number,force=false){
  if(!Number.isFinite(x)||!Number.isFinite(y))return
  const prev=snapshots[area]
  if(!force&&prev&&prev.x===x&&prev.y===y)return
  const next={x,y}
  snapshots[area]=next
  worldEvents.dispatchEvent(new CustomEvent<PlayerPosition>(positionEvents[area],{detail:next}))
}
export function publishPosition(x:number,y:number,force=false){publishAreaPosition('genesis',x,y,force)}
export function publishCribPosition(x:number,y:number,force=false){publishAreaPosition('crib',x,y,force)}
export function publishClubPosition(x:number,y:number,force=false){publishAreaPosition('club',x,y,force)}
export function publishRelayPosition(x:number,y:number,force=false){publishAreaPosition('relay',x,y,force)}
export function publishSoundPulse(x:number,y:number,color:number){
  worldEvents.dispatchEvent(new CustomEvent('sound-pulse',{detail:{x,y,color}}))
}
