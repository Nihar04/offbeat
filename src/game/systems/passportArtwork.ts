import type { PassportSnapshot } from './sonicPassport'
import { SONIC_ARCHETYPES } from './sonicDNA'

export const PASSPORT_WIDTH=1080
export const PASSPORT_HEIGHT=1350
const colors={bg:'#101019',ink:'#f6f3fb',sub:'#bbb6cc',violet:'#ab8eff',lime:'#c6ff48',blue:'#48d8ff',line:'#3a334b'}
function label(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,color=colors.sub,size=25){
  ctx.font='500 '+size+'px monospace';ctx.fillStyle=color;ctx.fillText(text,x,y)
}
function fit(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,maxWidth:number,maxSize:number,minSize:number,color=colors.ink){
  let size=maxSize
  ctx.font='700 '+size+'px sans-serif'
  while(size>minSize&&ctx.measureText(text).width>maxWidth){size--;ctx.font='700 '+size+'px sans-serif'}
  const chars=Array.from(text)
  while(chars.length&&ctx.measureText(chars.join('')+(chars.length<Array.from(text).length?'…':'')).width>maxWidth)chars.pop()
  const fitted=chars.join('')+(chars.length<Array.from(text).length?'…':'')
  ctx.fillStyle=color;ctx.fillText(fitted,x,y)
}
function panel(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,title:string,value:string){
  ctx.fillStyle='#1c1928';ctx.fillRect(x,y,w,h)
  ctx.strokeStyle=colors.line;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h)
  label(ctx,title,x+24,y+37,colors.sub,22)
  fit(ctx,value,x+24,y+94,w-48,45,25)
}
export function drawPassport(canvas:HTMLCanvasElement,passport:PassportSnapshot){
  canvas.width=PASSPORT_WIDTH;canvas.height=PASSPORT_HEIGHT
  const ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('Your browser could not prepare the share card.')
  const W=PASSPORT_WIDTH,H=PASSPORT_HEIGHT
  const bg=ctx.createLinearGradient(0,0,W,H)
  bg.addColorStop(0,'#211a35');bg.addColorStop(.52,colors.bg);bg.addColorStop(1,'#13251f')
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
  ctx.strokeStyle='#625482';ctx.lineWidth=2;ctx.strokeRect(34,34,W-68,H-68)
  // Original geometric frequency rings, deliberately kept behind the typography.
  ctx.save()
  ctx.beginPath();ctx.rect(36,36,W-72,260);ctx.clip()
  ctx.lineWidth=2
  for(let i=0;i<9;i++){
    ctx.strokeStyle='rgba(171,142,255,'+(.07+i*.018)+')'
    ctx.beginPath();ctx.arc(915,128,90+i*23,0,Math.PI*2);ctx.stroke()
  }
  ctx.restore()
  fit(ctx,'OFFBEAT.',74,115,750,76,45,colors.lime)
  label(ctx,'SONIC PASSPORT',78,160,colors.ink,30)
  ctx.strokeStyle=colors.line;ctx.beginPath();ctx.moveTo(76,188);ctx.lineTo(1004,188);ctx.stroke()
  label(ctx,passport.headliner?'UNDERGROUND HEADLINER':'GENESIS CREATOR',78,233,passport.headliner?colors.lime:colors.violet,26)
  fit(ctx,passport.alias,76,327,928,78,38)
  label(ctx,'SONIC DNA',78,395,colors.violet,25)
  fit(ctx,SONIC_ARCHETYPES[passport.dna.archetype].name,76,465,928,53,30)
  if(passport.dna.groups){
    const g=passport.dna.groups
    const axes=[{name:'RHYTHM',n:g.rhythm,c:colors.lime},{name:'MELODY',n:g.melody,c:colors.violet},{name:'ATMOSPHERE',n:g.texture,c:colors.blue}]
    let left=78
    for(const axis of axes){const width=924*axis.n/100;ctx.fillStyle=axis.c;ctx.fillRect(left,503,width,18);left+=width}
    axes.forEach((axis,i)=>{
      label(ctx,axis.name,78+i*314,565,axis.c,22)
      fit(ctx,axis.n+'%',78+i*314,614,270,42,26)
    })
  }else{
    ctx.fillStyle='#302942';ctx.fillRect(78,503,924,18)
    label(ctx,'SAVE A MIX TO REVEAL YOUR SIGNATURE',78,571,colors.sub,25)
    label(ctx,'No arrangement evidence yet.',78,611,colors.sub,22)
  }
  panel(ctx,78,655,452,130,'LEVEL',String(passport.level))
  panel(ctx,550,655,452,130,'STORY MISSIONS',passport.missionCount+'/'+passport.missionTotal)
  panel(ctx,78,805,452,130,'SOUNDS FOUND',passport.dna.capturedCount+'/'+passport.dna.soundTotal)
  panel(ctx,550,805,452,130,'SAVED COMPOSITIONS',String(passport.savedCompositions))
  panel(ctx,78,955,452,130,'RATED SETS',String(passport.dna.ratedSets))
  panel(ctx,550,955,452,130,'PERSONAL BEST',passport.bestLabel)
  label(ctx,'MAKE NOISE.',78,1160,colors.lime,34)
  label(ctx,'SEASON 00 / DISTRICTS 00–01',78,1208,colors.sub,25)
  label(ctx,'LOCAL GAME PROFILE  •  1.0.0-beta.1',78,1267,colors.sub,22)
}
