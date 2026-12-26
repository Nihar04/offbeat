import { sampleEngine } from './sampleEngine'
import { studioTransport as transport } from './studioTransport'
import type { StudioTrack } from './studioTransport'
import { getSoundFragment } from '../game/entities/sounds'
import { useSoundStore } from '../stores/soundStore'
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const patterns: Record<string, number[]> = { kick:[0,4,8,12], snare:[4,12], hat:[0,2,4,6,8,10,12,14], bass:[0,6,8,14], synth:[2,10], texture:[0] }
const tracks: StudioTrack[] = []
for (const item of useSoundStore.getState().captured) {
  const sound = getSoundFragment(item.soundId)
  if (sound) tracks.push({sound, options:{...item.options}, steps:Array.from({length:16},(_,i)=>patterns[sound.category].includes(i)), volume:0.35, muted:false, solo:false})
}
transport.setTracks(tracks)
function range(parent: HTMLElement, name: string, min:number,max:number,value:number,change:(n:number)=>void) {
  const label=document.createElement('label'); const input=document.createElement('input'); const output=document.createElement('span'); input.type='range'; input.min=String(min);input.max=String(max);input.value=String(value);input.setAttribute('aria-label',name);output.textContent=`${name}: ${value} `;input.oninput=()=>{output.textContent=`${name}: ${input.value} `;change(Number(input.value))};label.append(output,input);parent.append(label)
}
range(el('controls'),'BPM',60,180,124,n=>transport.bpm=n)
range(el('controls'),'Swing',0,60,18,n=>transport.swing=n)
range(el('controls'),'Master',0,100,75,n=>transport.volume=n/100)
for (const t of tracks) {
  const row=document.createElement('section');const title=document.createElement('strong');title.textContent=t.sound.name;row.append(title)
  range(row,'Volume',0,100,35,n=>{t.volume=n/100;transport.setTracks(tracks)})
  for(const key of ['muted','solo'] as const){const label=document.createElement('label');const input=document.createElement('input');input.type='checkbox';input.onchange=()=>{t[key]=input.checked;transport.setTracks(tracks)};label.append(input,key);row.append(label)}
  const steps=document.createElement('div');for(let i=0;i<16;i++){const b=document.createElement('button');b.textContent=String(i+1);const update=()=>{b.style.color=t.steps[i]?'#c6ff48':'#92929f';b.setAttribute('aria-pressed',String(t.steps[i]))};b.onclick=()=>{t.steps[i]=!t.steps[i];update()};update();steps.append(b)}row.append(steps);el('tracks').append(row)
}
el('status').textContent=tracks.length?`${tracks.length} captured instruments loaded`:'Capture sounds in Genesis first, then reload this page.'
el('play').onclick=()=>{if(tracks.length)void transport.start().catch(e=>{el('status').textContent=String(e)})}
el('stop').onclick=()=>transport.stop()
el<HTMLInputElement>('mute').onchange=e=>sampleEngine.setMuted((e.target as HTMLInputElement).checked)
const canvas=el<HTMLCanvasElement>('spectrum');const ctx=canvas.getContext('2d');const data=new Uint8Array(512);let frame=0
function draw(){const step=transport.getStep();el('step').textContent=step<0?'Stopped / starting':`Step ${step+1} / 16`;const analyser=sampleEngine.getAnalyser();if(ctx){ctx.clearRect(0,0,700,120);if(analyser){analyser.getByteFrequencyData(data);ctx.fillStyle='#c6ff48';for(let i=0;i<128;i++)ctx.fillRect(i*5.46,120-data[i]/255*120,4,data[i]/255*120)}}frame=requestAnimationFrame(draw)}draw()
window.addEventListener('pagehide',()=>{transport.stop();sampleEngine.stopAll();cancelAnimationFrame(frame)})
