import { useEffect, useRef, useState } from 'react'
import { sampleEngine } from '../../audio/sampleEngine'
import { studioTransport } from '../../audio/studioTransport'
import { clubTransport, DECKS, initialClubControls, filterFrequency } from '../../audio/clubTransport'
import type { ClubControls, ClubFrame, Deck, DeckControls } from '../../audio/clubTransport'
import { useStudioStore } from '../../stores/studioStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useSoundStore } from '../../stores/soundStore'
import { prepareDeck } from '../../game/systems/clubPerformance'
import { canEnterUnderground } from '../../game/systems/clubLayout'
import { audibleTrackCount } from '../../game/systems/studioMission'
import { worldInput } from '../../game/systems/worldEvents'
import StudioSignal from '../studio/StudioSignal'
import ClubCrowdPanel from './ClubCrowdPanel'
import ClubRatingPanel from './ClubRatingPanel'
import { abortRating, beginRating, resetRating } from '../../game/systems/clubRatingSession'
import '../../styles/studio.css'
import '../../styles/club.css'

interface Props { ownerId:string; onClose:()=>void; muted:boolean; onToggleMute:()=>void }
type Playback = 'idle'|'starting'|'playing'
const idleFrame = ():ClubFrame=>({step:-1,bars:0,active:{a:null,b:null},queued:{a:null,b:null},running:false})
const percent=(value:number)=>Math.round(value*100)

export default function ClubSoundcheck({ownerId,onClose,muted,onToggleMute}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const generation=useRef(0)
  const busy=useRef(false)
  const mounted=useRef(false)
  const [selection,setSelection]=useState<Record<Deck,string>>({a:'',b:''})
  const [playback,setPlayback]=useState<Playback>('idle')
  const [frame,setFrame]=useState<ClubFrame>(idleFrame)
  const [controls,setControls]=useState<ClubControls>(initialClubControls)
  const controlsRef=useRef(controls)
  const [error,setError]=useState('')
  const library=useStudioStore(s=>s.projects)
  const boundOwner=useStudioStore(s=>s.ownerId)
  const storageError=useStudioStore(s=>s.error)
  const projects=boundOwner===ownerId?library:[]
  const soundStoreOwner=useSoundStore(s=>s.ownerId)
  const captured=useSoundStore(s=>s.captured)
  const activePlayer=usePlayerStore(s=>s.player)
  const authorized=activePlayer?.id===ownerId&&canEnterUnderground(activePlayer.completedMissions)
  const selected={a:projects.find(p=>p.id===selection.a),b:projects.find(p=>p.id===selection.b)}
  const usable=(side:Deck)=>{
    const p=selected[side]
    return !!p&&p.ownerId===ownerId&&soundStoreOwner===ownerId&&audibleTrackCount(p.draft)>0&&p.draft.tracks.every(t=>captured.some(s=>s.soundId===t.soundId))
  }
  const changeControls=(next:ClubControls)=>{
    controlsRef.current=next
    setControls(next)
    clubTransport.updateControls(next)
  }
  const patch=(value:Partial<Omit<ClubControls,'decks'>>)=>changeControls({...controlsRef.current,...value})
  const patchDeck=(side:Deck,value:Partial<DeckControls>)=>changeControls({...controlsRef.current,decks:{...controlsRef.current.decks,[side]:{...controlsRef.current.decks[side],...value}}})

  function halt(){
    generation.current++;busy.current=false
    abortRating()
    clubTransport.stop()
    sampleEngine.stopAll()
    setPlayback('idle');setFrame(idleFrame())
  }

  useEffect(()=>{
    const element=dialog.current
    mounted.current=true
    resetRating()
    useStudioStore.getState().bindOwner(ownerId)
    const store=useStudioStore.getState()
    const first=store.ownerId===ownerId?store.projects[0]:undefined
    setSelection({a:first?.id??'',b:''})
    const next=initialClubControls(first?.draft.bpm,first?.draft.swing)
    controlsRef.current=next;setControls(next)
    if(element&&!element.open)element.showModal()
    const onPageHide=()=>{
      generation.current++;busy.current=false
      abortRating("Page left before the rated set finished.")
      clubTransport.stop();sampleEngine.stopAll()
      setPlayback('idle');setFrame(idleFrame())
    }
    const onVisibility=()=>{if(document.hidden)abortRating('Keep the game visible during rated sets.')}
    window.addEventListener('pagehide',onPageHide)
    document.addEventListener('visibilitychange',onVisibility)
    return ()=>{
      mounted.current=false;generation.current++;busy.current=false
      abortRating()
      clubTransport.stop();sampleEngine.stopAll()
      window.removeEventListener('pagehide',onPageHide)
      document.removeEventListener('visibilitychange',onVisibility)
      if(element?.open)element.close()
    }
  },[ownerId])

  useEffect(()=>{
    if(playback!=='playing')return
    const poll=()=>setFrame(clubTransport.getFrame())
    poll()
    const timer=window.setInterval(poll,50)
    return ()=>window.clearInterval(timer)
  },[playback])

  function select(side:Deck,id:string){
    setSelection(previous=>({...previous,[side]:id}))
    setError('')
    // When preparing the set, Deck A sets the original clock by default.
    // Loading/cueing another mix during a set never changes the live clock.
    if(side==='a'&&playback==='idle'){
      const project=projects.find(p=>p.id===id)
      if(project)patch({bpm:project.draft.bpm,swing:project.draft.swing})
    }
  }
  function getPlan(id:string){
    const player=usePlayerStore.getState().player
    const vault=useSoundStore.getState()
    const store=useStudioStore.getState()
    const project=store.ownerId===ownerId?store.projects.find(p=>p.id===id):undefined
    if(worldInput.area!=='club'||worldInput.transitioning||!player||player.id!==ownerId||!canEnterUnderground(player.completedMissions)||vault.ownerId!==ownerId||!project){
      throw new Error('This composition is unavailable for the current guest.')
    }
    return prepareDeck(project,ownerId,vault.captured.map(s=>s.soundId))
  }
  async function play(rated:boolean){
    if(!selected.a||busy.current||playback!=='idle'||!mounted.current)return
    setError('')
    resetRating()
    const token=++generation.current
    busy.current=true;setPlayback('starting')
    try{
      const a=getPlan(selected.a.id)
      const b=selected.b?getPlan(selected.b.id):null
      studioTransport.stop();studioTransport.setQualification(null)
      sampleEngine.stopAll()
      const started=await clubTransport.start(a,b,controlsRef.current)
      if(mounted.current&&generation.current===token){
        if(started&&rated)beginRating(ownerId,clubTransport.getRatingClock())
        setPlayback(started?'playing':'idle')
        setFrame(started?clubTransport.getFrame():idleFrame())
      }
    }catch(e){
      if(mounted.current&&generation.current===token){
        abortRating("Unable to start rated playback.")
        clubTransport.stop();sampleEngine.stopAll();setPlayback('idle')
        setError(e instanceof Error?e.message:'Unable to start the DJ set.')
      }
    }finally{
      if(generation.current===token)busy.current=false
    }
  }
  function cue(side:Deck){
    const p=selected[side]
    if(!p||playback!=='playing')return
    setError('')
    try{
      if(!clubTransport.cue(side,getPlan(p.id)))throw new Error('Start the set before cueing a composition.')
      setFrame(clubTransport.getFrame())
    }catch(e){setError(e instanceof Error?e.message:'Unable to cue composition.')}
  }
  function close(){halt();onClose()}
  function resetMixer(){
    changeControls({...controlsRef.current,master:1,crossfade:-1,decks:{a:{trim:1,filter:1,cut:false},b:{trim:1,filter:1,cut:false}}})
  }
  const titleFor=(id:string|null)=>projects.find(p=>p.id===id)?.name??(id?'Composition':'Empty')
  const ready=authorized&&!storageError&&usable('a')&&(!selection.b||usable('b'))

  return <dialog ref={dialog} className="club-soundcheck club-live-deck" aria-label="Underground live DJ booth" onCancel={e=>{e.preventDefault();close()}}>
    <header className="club-booth-header">
      <div><span>THE UNDERGROUND / DJ BOOTH</span><h1>Live set<span>.</span></h1></div>
      <button autoFocus type="button" onClick={close}>CLOSE [ESC]</button>
    </header>
    <div className="club-booth-body">
      {storageError&&<p className="club-error" role="alert">{storageError}</p>}
      {!storageError&&!projects.length&&<p>Save a composition at the Frequency Console in The Crib, then return here.</p>}
      <ClubCrowdPanel />
      <ClubRatingPanel />
      <div className="club-clock">
        <div className="club-clock-time"><strong>{controls.bpm}</strong><span>BPM · SYNCED CLOCK</span></div>
        <div className="club-clock-time"><strong>{frame.bars}</strong><span>FULL BARS</span></div>
        <label className="club-slider"><span>Tempo <b>{controls.bpm} BPM</b></span><input aria-label="Set tempo" type="range" min="60" max="180" step="1" value={controls.bpm} onChange={e=>patch({bpm:Number(e.target.value)})}/></label>
        <label className="club-slider"><span>Swing <b>{controls.swing}%</b></span><input aria-label="Set swing" type="range" min="0" max="60" step="1" value={controls.swing} onChange={e=>patch({swing:Number(e.target.value)})}/></label>
      </div>
      <div className="club-playhead" role="img" aria-label={frame.step>=0?`Playing step ${frame.step+1} of 16`:'16-step playback stopped'}>
        {Array.from({length:16},(_,i)=><span key={i} className={frame.step===i?'active':undefined}/>)}
      </div>
      <div className="club-decks">
        {DECKS.map(side=>{
          const p=selected[side],d=controls.decks[side]
          return <section key={side} className={`club-deck club-deck-${side}`}>
            <div className="club-deck-title"><h2>DECK {side.toUpperCase()}</h2><span>{playback==='playing'?(frame.queued[side]?'CUED':frame.active[side]?'LIVE':'EMPTY'):'READY'}</span></div>
            <div className="club-deck-current"><span>{playback==='playing'?'ON DECK':'LOADED'}</span><strong>{playback==='playing'?titleFor(frame.active[side]):p?.name??'Empty'}</strong>
              {playback==='playing'&&frame.queued[side]&&<small>Next bar: {titleFor(frame.queued[side])}</small>}
            </div>
            <label className="club-field"><span>Choose saved composition</span>
              <select aria-label={`Deck ${side.toUpperCase()} composition`} value={selection[side]} disabled={!projects.length||playback==='starting'} onChange={e=>select(side,e.target.value)}>
                <option value="">{side==='a'?'Choose a composition':'Empty deck'}</option>
                {projects.map(project=><option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            {p?<div className="club-deck-meta"><span>{p.draft.bpm} original BPM</span><span>{p.draft.swing}% swing</span><span>{audibleTrackCount(p.draft)} tracks</span><span>{percent(p.draft.masterVolume)}% saved gain</span></div>:<p>{side==='a'?'Load the first mix to start.':'Optional. Cue a second mix for transitions.'}</p>}
            {p&&!usable(side)&&<p className="club-error">This mix is silent or contains unavailable sounds. Edit it in The Crib.</p>}
            <div className="club-deck-buttons">
              <button type="button" disabled={playback!=='playing'||!usable(side)||!authorized} onClick={()=>cue(side)}>CUE NEXT BAR</button>
              <button type="button" disabled={!p} onClick={()=>{if(p)patch({bpm:p.draft.bpm,swing:p.draft.swing})}}>USE TEMPO</button>
            </div>
            <label className="club-slider"><span>Channel trim <b>{percent(d.trim)}%</b></span><input aria-label={`Deck ${side.toUpperCase()} trim`} type="range" min="0" max="100" value={percent(d.trim)} onChange={e=>patchDeck(side,{trim:Number(e.target.value)/100})}/></label>
            <label className="club-slider"><span>Low-pass filter <b>{d.filter===1?'OPEN':Math.round(filterFrequency(d.filter))+' Hz'}</b></span><input aria-label={`Deck ${side.toUpperCase()} filter`} type="range" min="0" max="100" value={percent(d.filter)} onChange={e=>patchDeck(side,{filter:Number(e.target.value)/100})}/></label>
            <button type="button" className="club-cut" aria-pressed={d.cut} onClick={()=>patchDeck(side,{cut:!d.cut})}>{d.cut?'CHANNEL CUT · RESTORE':'CUT CHANNEL'}</button>
          </section>
        })}
      </div>
      <section className="club-mixer">
        <div className="club-mixer-title"><h2>Live mixer</h2><button type="button" onClick={resetMixer}>RESET MIXER</button></div>
        <label className="club-slider"><span>Crossfader <b>{controls.crossfade===-1?'A only':controls.crossfade===1?'B only':controls.crossfade===0?'Balanced':controls.crossfade<0?'Toward A':'Toward B'}</b></span><input className="club-crossfader" aria-label="Crossfader between deck A and B" type="range" min="-100" max="100" value={Math.round(controls.crossfade*100)} onChange={e=>patch({crossfade:Number(e.target.value)/100})}/></label>
        <div className="club-fader-stops"><button type="button" onClick={()=>patch({crossfade:-1})}>A</button><button type="button" onClick={()=>patch({crossfade:0})}>CENTER</button><button type="button" onClick={()=>patch({crossfade:1})}>B</button></div>
        <label className="club-slider"><span>Set master <b>{percent(controls.master)}%</b></span><input aria-label="Set master volume" type="range" min="0" max="100" value={percent(controls.master)} onChange={e=>patch({master:Number(e.target.value)/100})}/></label>
        <StudioSignal />
      </section>
      <div className="club-booth-actions">
        <button type="button" className="club-play" disabled={!ready||playback!=='idle'} onClick={()=>void play(true)}>{playback==='starting'?'STARTING…':playback==='playing'?'SET LIVE':'START RATED SET'}</button>
        <button type="button" disabled={!ready||playback!=='idle'} onClick={()=>void play(false)}>PRACTICE SET</button>
        <button type="button" disabled={playback==='idle'} onClick={halt}>STOP SET</button>
        <button type="button" aria-pressed={muted} onClick={onToggleMute}>{muted?'UNMUTE':'MUTE'}</button>
      </div>
      <p className="club-status" aria-live="polite">{playback==='playing'?(muted?'Live set • global sound muted':'Live set running • both decks share the beat'):playback==='starting'?'Starting audio…':'Ready • select mixes, then start'}</p>
      {error&&<p className="club-error" role="alert">{error}</p>}
      <p className="club-note">Cue changes land on the next schedulable bar. Crossfade, filter and cut in real time. Practice earns no rewards. Rated sets evaluate the first 12 full bars; only higher personal-best grade tiers unlock extra XP and credits.</p>
    </div>
  </dialog>
}
