import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { sampleEngine } from '../../audio/sampleEngine'
import type { SampleOptions } from '../../audio/sampleEngine'
import { isMelodic, noteName } from '../../audio/studioMusic'
import { SOUND_FRAGMENTS } from '../../game/entities/sounds'
import type { SoundFragment } from '../../game/entities/sounds'
import { useSoundStore } from '../../stores/soundStore'
import { usePlayerStore } from '../../stores/playerStore'
import StudioSignal from './StudioSignal'
import '../../styles/studio.css'

const KEYS=['a','w','s','e','d','f','t','g','y','h','u','j','k']
const WHITE=[0,2,4,5,7,9,11,12]
const BLACK=[{note:1,position:1},{note:3,position:2},{note:6,position:4},{note:8,position:5},{note:10,position:6}]
type Mode = 'pads' | 'synth'
interface Props { mode:Mode; onClose:()=>void; muted:boolean; onToggleMute:()=>void }

export default function PerformanceStation({mode,onClose,muted,onToggleMute}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const mounted=useRef(false)
  const timers=useRef(new Map<string,ReturnType<typeof setTimeout>>())
  const [lit,setLit]=useState<Record<string,boolean>>({})
  const [instrumentId,setInstrumentId]=useState('')
  const [octave,setOctave]=useState(0)
  const [error,setError]=useState('')
  const playerId=usePlayerStore(s=>s.player?.id)
  const vaultOwner=useSoundStore(s=>s.ownerId)
  const captured=useSoundStore(s=>s.captured)
  const owned=playerId&&vaultOwner===playerId?captured:[]
  const melodic=SOUND_FRAGMENTS.filter(sound=>isMelodic(sound)&&owned.some(t=>t.soundId===sound.id))
  const chosen=melodic.find(sound=>sound.id===instrumentId)??melodic[0]
  const chosenOptions=owned.find(t=>t.soundId===chosen?.id)?.options

  useEffect(()=>{
    mounted.current=true
    const element=dialog.current
    if(element&&!element.open)element.showModal()
    const pending=timers.current
    const halt=()=>{sampleEngine.stopAll();for(const timer of pending.values())clearTimeout(timer);pending.clear()}
    window.addEventListener('pagehide',halt)
    return ()=>{
      mounted.current=false
      window.removeEventListener('pagehide',halt)
      halt()
      if(element?.open)element.close()
    }
  },[])
  const trigger=useCallback((sound:SoundFragment,options:SampleOptions,offset:number,id:string)=>{
    if(!mounted.current)return
    // Recheck ownership at the point of playback, including keyboard triggers.
    const owner=usePlayerStore.getState().player?.id
    const current=useSoundStore.getState()
    if(!owner||current.ownerId!==owner||!current.captured.some(t=>t.soundId===sound.id))return
    const previous=timers.current.get(id)
    if(previous!==undefined)clearTimeout(previous)
    setLit(old=>({...old,[id]:true}));setError('')
    timers.current.set(id,setTimeout(()=>{
      timers.current.delete(id)
      if(mounted.current)setLit(old=>({...old,[id]:false}))
    },160))
    void sampleEngine.play(sound,{...options,pitch:options.pitch+offset}).catch(e=>{
      if(mounted.current)setError(e instanceof Error?e.message:'Audio unavailable.')
    })
  },[])
  useEffect(()=>{
    function keyDown(event:KeyboardEvent){
      if(event.repeat||event.ctrlKey||event.altKey||event.metaKey||event.defaultPrevented)return
      if(event.target instanceof HTMLElement&&event.target.closest('input,select,textarea,[contenteditable]'))return
      const key=event.key.toLowerCase()
      if(mode==='pads'){
        const index='123456'.indexOf(key)
        if(key.length!==1||index<0)return
        const sound=SOUND_FRAGMENTS[index]
        const item=owned.find(x=>x.soundId===sound.id)
        if(item){event.preventDefault();trigger(sound,item.options,0,sound.id)}
      }else if(chosen&&chosenOptions){
        const index=KEYS.indexOf(key)
        if(index<0)return
        event.preventDefault();trigger(chosen,chosenOptions,octave*12+index,'key-'+index)
      }
    }
    window.addEventListener('keydown',keyDown)
    return ()=>window.removeEventListener('keydown',keyDown)
  },[mode,owned,chosen,chosenOptions,octave,trigger])

  function stopSounds(){
    sampleEngine.stopAll()
    for(const timer of timers.current.values())clearTimeout(timer)
    timers.current.clear();setLit({})
  }
  function pianoKey(index:number,black:boolean,position?:number){
    if(!chosen||!chosenOptions)return null
    const note=noteName(chosen,chosenOptions,octave*12+index)
    return <button key={index}
      type="button" className={`fc-piano-key ${black?'black':'white'} ${lit['key-'+index]?'lit':''}`}
      style={black&&position!==undefined?{left:`${position*12.5-4}%`}:undefined}
      aria-label={`Play ${note} (${KEYS[index].toUpperCase()})`}
      onClick={()=>trigger(chosen,chosenOptions,octave*12+index,'key-'+index)}>
      <b>{note}</b><small>{KEYS[index].toUpperCase()}</small>
    </button>
  }
  return <dialog ref={dialog} className="crib-studio-dialog fc-performance-dialog" aria-label={mode==='pads'?'Live Pads':'Synth Keyboard'} onCancel={e=>{e.preventDefault();onClose()}}>
    <div className="fc">
      <header className="fc-header">
        <div><small>OFFBEAT / THE CRIB</small><h1>{mode==='pads'?'LIVE PADS':'SYNTH KEYBOARD'}<span>.</span></h1></div>
        <button autoFocus onClick={onClose}>CLOSE [ESC]</button>
      </header>
      <section className="fc-panel">
        <div className="fc-heading">
          <h2>{mode==='pads'?'CAPTURED SOUNDS':'MELODIC INSTRUMENTS'}</h2>
          <div className="fc-actions"><button onClick={stopSounds}>STOP ALL</button><button aria-pressed={muted} onClick={onToggleMute}>GLOBAL MUTE</button></div>
        </div>
        {mode==='pads'?<>
          <p>Tap a pad or press 1–6. Only captured instruments can play.</p>
          <div className="fc-pads">{SOUND_FRAGMENTS.map((sound,index)=>{
            const item=owned.find(t=>t.soundId===sound.id)
            return <button key={sound.id} disabled={!item}
              style={{'--pad':sound.color} as CSSProperties}
              className={'fc-pad'+(lit[sound.id]?' lit':'')}
              aria-label={item?`Play ${sound.name}, key ${index+1}`:`${sound.name}, locked`}
              onClick={()=>{if(item)trigger(sound,item.options,0,sound.id)}}>
              <span className="fc-pad-number">{index+1}</span><b>{sound.name}</b><small>{item?sound.category:'LOCKED'}</small>
            </button>
          })}</div>
          <p>{owned.length}/6 sounds unlocked</p>
        </>:chosen&&chosenOptions?<>
          <div className="fc-melody-controls">
            <label className="fc-field"><span>Instrument</span><select value={chosen.id} onChange={e=>{stopSounds();setInstrumentId(e.target.value)}}>{melodic.map(sound=><option value={sound.id} key={sound.id}>{sound.name}</option>)}</select></label>
            <label className="fc-field"><span>Octave shift</span><select value={octave} onChange={e=>{stopSounds();setOctave(Number(e.target.value))}}><option value={-1}>−1</option><option value={0}>0</option><option value={1}>+1</option></select></label>
          </div>
          <p>Tap the keys or use A W S E D F T G Y H U J K. Each key triggers a note with its saved sound envelope.</p>
          <div className="fc-piano-scroll"><div className="fc-piano">
            <div className="fc-piano-whites">{WHITE.map(index=>pianoKey(index,false))}</div>
            {BLACK.map(key=>pianoKey(key.note,true,key.position))}
          </div></div>
          <small>Displayed note names include the saved mutation pitch. Key positions are relative to the original root.</small>
        </>:<p>Capture Subterranean, Ghost Signal or Genesis Echo to unlock melodic performance.</p>}
        {error&&<p role="alert" className="fc-error">{error}</p>}
      </section>
      <StudioSignal/>
      <footer>Live performance · one-shot notes · no recording yet</footer>
    </div>
  </dialog>
}
