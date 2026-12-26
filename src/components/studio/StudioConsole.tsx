import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { studioTransport as transport } from '../../audio/studioTransport'
import type { StudioTrack } from '../../audio/studioTransport'
import { blankNotes, isMelodic, NOTE_OFFSETS, noteName } from '../../audio/studioMusic'
import { sampleEngine } from '../../audio/sampleEngine'
import { getSoundFragment } from '../../game/entities/sounds'
import { useSoundStore } from '../../stores/soundStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useStudioStore } from '../../stores/studioStore'
import { hasPattern, ownsDraft, restoreTracks, snapshotDraft } from '../../stores/studioProjects'
import type { Composition, StudioDraft } from '../../stores/studioProjects'
import { audibleTrackCount, missionUnlocked, qualifiedDraftKey, REQUIRED_BARS, STUDIO_MISSION_ID, STUDIO_REWARD_XP, STUDIO_REWARD_CR } from '../../game/systems/studioMission'
import StudioChallengePanel from '../lab/StudioChallengePanel'
import StudioMissionCard from './StudioMissionCard'
import StudioSignal from './StudioSignal'
import CompositionLibrary from './CompositionLibrary'
import '../../styles/studio.css'

type Captured = ReturnType<typeof useSoundStore.getState>['captured']
const NO_CAPTURED: Captured = []
const NO_PROJECTS: Composition[] = []
const demo: Record<string, number[]> = {
  kick:[0,4,8,12],hat:[2,6,10,14],snare:[4,12],bass:[0,6,8,14],synth:[2,10],texture:[0],
}
function newTracks(captured: Captured): StudioTrack[] {
  return captured.flatMap(item => {
    const sound = getSoundFragment(item.soundId)
    return sound ? [{sound,options:{...item.options},steps:Array<boolean>(16).fill(false),notes:blankNotes(),volume:.35,muted:false,solo:false}] : []
  })
}
function syncTracks(captured: Captured, old: StudioTrack[], snapshot: boolean): StudioTrack[] {
  return newTracks(captured).map(fresh => {
    const previous = old.find(t=>t.sound.id===fresh.sound.id)
    return previous ? {...previous,sound:fresh.sound,options:snapshot?{...previous.options}:fresh.options} : fresh
  })
}
function Range({name,value,min=0,max=100,onChange}:{name:string;value:number;min?:number;max?:number;onChange:(n:number)=>void}) {
  return <label className="fc-range"><span>{name} <b>{value}</b></span><input type="range" min={min} max={max} value={value} onChange={e=>onChange(Number(e.target.value))}/></label>
}
interface StudioConsoleProps {
  active?: boolean
  onClose?: () => void
  worldMuted?: boolean
  onToggleWorldMute?: () => void
}

export default function StudioConsole({ active = true, onClose, worldMuted, onToggleWorldMute }: StudioConsoleProps = {}) {
  const player = usePlayerStore(s=>s.player)
  const ownerId = player?.id ?? null
  const vaultOwner = useSoundStore(s=>s.ownerId)
  const vault = useSoundStore(s=>s.captured)
  const captured = ownerId && ownerId === vaultOwner ? vault : NO_CAPTURED
  const [draftOwner,setDraftOwner] = useState(ownerId)
  const ownerReady = !!ownerId && ownerId===vaultOwner && ownerId===draftOwner
  const [tracks,setTracks] = useState<StudioTrack[]>(()=>newTracks(captured))
  const [bpm,setBpm] = useState(124)
  const [swing,setSwing] = useState(18)
  const [volume,setVolume] = useState(75)
  const [name,setName] = useState('')
  const [selectedId,setSelectedId] = useState<string|null>(null)
  const [snapshot,setSnapshot] = useState(false)
  const [status,setStatus] = useState('')
  const [error,setError] = useState('')
  const [audioError,setAudioError] = useState('')
  const [playing,setPlaying] = useState(false)
  const [step,setStep] = useState(-1)
  const [bars,setBars] = useState(0)
  const [localMuted,setLocalMuted] = useState(false)
  const [melodyId,setMelodyId] = useState('')
  const [melodyStep,setMelodyStep] = useState(0)
  const muted = worldMuted ?? localMuted
  const integrated = worldMuted !== undefined
  const canvas = useRef<HTMLCanvasElement>(null)
  const token = useRef(0)
  const busy = useRef(false)
  const boundOwner = useStudioStore(s=>s.ownerId)
  const library = useStudioStore(s=>s.projects)
  const libraryError = useStudioStore(s=>s.error)
  const bindOwner = useStudioStore(s=>s.bindOwner)
  const projects = ownerId && boundOwner === ownerId ? library : NO_PROJECTS
  const draft = useMemo(()=>snapshotDraft(tracks,bpm,swing,volume/100),[tracks,bpm,swing,volume])
  const missionEligible = Boolean(active && integrated && ownerReady && player && missionUnlocked(player.completedMissions) &&
    !player.completedMissions.includes(STUDIO_MISSION_ID) && player.studioMission?.consoleOpened)
  const unmutedKey = useMemo(()=>qualifiedDraftKey(draft),[draft])
  const missionKey = missionEligible && !muted ? unmutedKey : null
  const activeTracks = useMemo(()=>audibleTrackCount(draft,muted),[draft,muted])
  const matchesCurrent = unmutedKey !== null && unmutedKey === player?.studioMission?.verifiedDraftKey
  const missionRef = useRef<{ownerId:string;key:string;draft:StudioDraft}|null>(null)
  const attemptedProof = useRef<string|null>(null)

  const pollMission = useCallback(()=>{
    const current=missionRef.current
    const result=transport.getQualifiedProgress()
    const earned=current && result.key===current.key ? result.bars : 0
    setBars(earned)
    if (!current || earned<REQUIRED_BARS) return
    const state=usePlayerStore.getState()
    if(state.player?.studioMission?.verifiedDraftKey===current.key || attemptedProof.current===current.key)return
    attemptedProof.current=current.key
    try {state.verifyStudioPlayback(current.ownerId,current.draft,earned)}
    catch(e){setError(e instanceof Error?e.message:'Mission progress could not be saved.')}
  },[])

  useEffect(()=>{
    if (draftOwner === ownerId) return
    token.current++; busy.current=false; transport.stop()
    setDraftOwner(ownerId); setTracks(newTracks(captured)); setSnapshot(false)
    setName('');setSelectedId(null);setBpm(124);setSwing(18);setVolume(75)
    setPlaying(false);setStep(-1);setStatus('');setError('');setAudioError('')
  },[draftOwner,ownerId,captured])
  useEffect(()=>{setTracks(old=>syncTracks(captured,old,snapshot))},[captured,snapshot])
  useEffect(()=>{if(active) bindOwner(ownerId)},[ownerId,active,bindOwner])
  useEffect(()=>{if(active) transport.setTracks(ownerReady?tracks:[])},[active,tracks,ownerReady])
  useEffect(()=>{if(active){transport.bpm=bpm;transport.swing=swing;transport.volume=volume/100}},[active,bpm,swing,volume])
  useEffect(()=>{if(active) sampleEngine.setMuted(muted)},[active,muted])
  useEffect(()=>{
    transport.setQualification(missionKey)
    const previous=missionRef.current
    missionRef.current=missionKey&&ownerId?{ownerId,key:missionKey,draft}:null
    if(previous?.key!==missionKey){attemptedProof.current=null;setBars(0)}
    if(missionKey&&ownerId&&!player?.studioMission?.arranged) {
      try{usePlayerStore.getState().recordStudioMilestone(ownerId,'arranged')}
      catch(e){setError(e instanceof Error?e.message:'Mission progress could not be saved.')}
    }
  },[missionKey,ownerId,draft,player?.studioMission?.arranged])
  useEffect(()=>{
    if (!active) {
      token.current++;busy.current=false;transport.stop();setPlaying(false);setStep(-1);setBars(0)
      return
    }
    let frame=0
    const data=new Uint8Array(512)
    function draw() {
      setStep(transport.getStep())
      pollMission()
      const c=canvas.current
      const ctx=c?.getContext('2d')
      if(c&&ctx){
        ctx.clearRect(0,0,c.width,c.height)
        const analyser=sampleEngine.getAnalyser()
        if(analyser){
          analyser.getByteFrequencyData(data);ctx.fillStyle='#c6ff48'
          for(let i=0;i<128;i++){const h=data[i]/255*c.height;ctx.fillRect(i*c.width/128,c.height-h,c.width/128-2,h)}
        }
      }
      frame=requestAnimationFrame(draw)
    }
    function halt(){pollMission();token.current++;busy.current=false;transport.stop();setPlaying(false);setStep(-1);setBars(0)}
    draw();window.addEventListener('pagehide',halt)
    return ()=>{window.removeEventListener('pagehide',halt);cancelAnimationFrame(frame);token.current++;busy.current=false;transport.stop();if(!integrated)sampleEngine.setMuted(false)}
  },[active,integrated,pollMission])

  function stop(){pollMission();token.current++;busy.current=false;transport.stop();setPlaying(false);setStep(-1);setBars(0)}
  async function play(){
    if(!active||!ownerReady||busy.current||playing||!tracks.length)return
    busy.current=true
    attemptedProof.current=null
    const id=++token.current
    setAudioError('')
    try {await transport.start();if(id===token.current)setPlaying(true)}
    catch(e){if(id===token.current){transport.stop();setAudioError(String(e))}}
    finally{if(id===token.current)busy.current=false}
  }
  function update(id:string,change:(t:StudioTrack)=>StudioTrack){setTracks(old=>old.map(t=>t.sound.id===id?change(t):t))}
  function loadDemo(){
    setTracks(old=>old.map(t=>{
      const notes=blankNotes()
      if(t.sound.category==='bass') {notes[6]=7;notes[14]=5}
      if(t.sound.category==='synth') notes[10]=7
      return {...t,steps:Array.from({length:16},(_,i)=>demo[t.sound.category].includes(i)),notes}
    }))
  }
  function save(updateExisting:boolean) {
    if(!ownerReady||!ownerId)return
    try {
      setError('')
      pollMission()
      if(updateExisting && (!selectedId || !projects.some(p=>p.id===selectedId))) throw new Error('Load an existing composition first.')
      const saved=useStudioStore.getState().saveProject(ownerId,name,draft,updateExisting?selectedId??undefined:undefined)
      setSelectedId(saved.id);setName(saved.name);setSnapshot(true);setStatus(`Saved — ${saved.name}`)
      if(integrated&&active) {
        const awarded=usePlayerStore.getState().completeStudioMission(ownerId,saved.draft)
        if(awarded)setStatus(`MISSION COMPLETE — Make Your Frequency. +${STUDIO_REWARD_XP} XP / +${STUDIO_REWARD_CR} CR`)
      }
    } catch(e){setError(e instanceof Error?e.message:String(e))}
  }
  function load(project:Composition) {
    if(!ownerReady||!ownerId||project.ownerId!==ownerId)return
    try {
      setError('')
      if(!ownsDraft(project.draft,captured.map(t=>t.soundId))) throw new Error('This project contains sounds you have not captured.')
      if(!window.confirm('Load this composition? Unsaved changes to the current draft will be replaced.'))return
      stop()
      setTracks(syncTracks(captured,restoreTracks(project.draft),true))
      setSnapshot(true);setName(project.name);setSelectedId(project.id)
      setBpm(project.draft.bpm);setSwing(project.draft.swing);setVolume(project.draft.masterVolume*100)
      setStatus(`Loaded — ${project.name}`)
    } catch(e){setError(e instanceof Error?e.message:String(e))}
  }
  function newBlank(){
    if(!window.confirm('Start a blank composition? Unsaved changes to this draft will be replaced.'))return
    stop();setTracks(newTracks(captured));setSnapshot(false);setSelectedId(null)
    setBpm(124);setSwing(18);setVolume(75);setName('');setError('');setStatus('New draft')
  }
  function duplicate(id:string) {
    if(!ownerReady||!ownerId)return
    try{setError('');const saved=useStudioStore.getState().duplicateProject(ownerId,id);setStatus(`Duplicated — ${saved.name}`)}
    catch(e){setError(e instanceof Error?e.message:String(e))}
  }
  function remove(id:string) {
    if(!ownerReady||!ownerId||!window.confirm('Delete this saved composition permanently?'))return
    try{setError('');useStudioStore.getState().deleteProject(ownerId,id);if(selectedId===id)setSelectedId(null);setStatus('Composition deleted. Your current draft is retained.')}
    catch(e){setError(e instanceof Error?e.message:String(e))}
  }
  const melodic = tracks.filter(t=>isMelodic(t.sound))
  const melody = melodic.find(t=>t.sound.id===melodyId) ?? melodic[0]
  const canSave = ownerReady && hasPattern(draft)

  return <div className="fc">
    <header className="fc-header">
      <div><small>OFFBEAT / THE CRIB</small><h1>FREQUENCY CONSOLE<span>.</span></h1><p>{name.trim()||'Untitled composition'}</p></div>
      {onClose ? <button autoFocus onClick={onClose}>CLOSE CONSOLE [ESC]</button> : <a href="/">Return to OFFBEAT</a>}
    </header>
    <section className="fc-panel fc-controls">
      <div className="fc-actions">
        <button className="fc-primary" disabled={playing||!ownerReady||!tracks.length} onClick={()=>void play()}>PLAY</button>
        <button onClick={stop}>STOP</button>
        <button aria-pressed={muted} onClick={()=>onToggleWorldMute?onToggleWorldMute():setLocalMuted(v=>!v)}>GLOBAL MUTE</button>
      </div>
      <Range name="BPM" min={60} max={180} value={bpm} onChange={setBpm}/>
      <Range name="SWING %" max={60} value={swing} onChange={setSwing}/>
      <Range name="MASTER %" value={Math.round(volume)} onChange={setVolume}/>
    </section>
    {audioError&&<p className="fc-error" role="alert">{audioError}</p>}
    {integrated&&<StudioMissionCard inConsole activeTracks={activeTracks} bars={bars} matchesCurrent={matchesCurrent}/>}
    {active&&integrated&&<StudioChallengePanel key={ownerId??'no-owner'} ownerId={ownerId} ownerReady={ownerReady} draft={draft} captured={captured} projects={projects} libraryReady={boundOwner===ownerId&&!libraryError}/>}
    <StudioSignal active={active}/>
    <section className="fc-panel">
      <div className="fc-heading"><h2>16 STEP SEQUENCER</h2>
        <div className="fc-actions">
          <button onClick={loadDemo}>DEMO</button>
          <button onClick={()=>setTracks(old=>old.map(t=>({...t,steps:Array<boolean>(16).fill(false),notes:blankNotes()})))}>CLEAR</button>
        </div>
      </div>
      <p>{tracks.length}/6 captured instruments · {step<0?'Ready':`Step ${step+1}/16`}</p>
      {!tracks.length&&<p>Capture sounds in Genesis, then return here.</p>}
      <div className="fc-scroll"><div className="fc-grid">
        <div className="fc-row"><small>INSTRUMENT</small>{Array.from({length:16},(_,i)=><small key={i} className={step===i?'fc-current':''}>{i+1}</small>)}</div>
        {tracks.map(t=><div className="fc-row" key={t.sound.id} style={{'--track':t.sound.color} as CSSProperties}>
          <div className="fc-name"><b>{t.sound.name}</b><small>{t.sound.category}</small></div>
          {t.steps.map((on,i)=><button key={i} className={`fc-step ${on?'on':''} ${step===i?'fc-current':''} ${i%4===0?'beat':''} ${melody?.sound.id===t.sound.id&&melodyStep===i?'editing':''}`}
            aria-label={`${t.sound.name} step ${i+1}${on&&isMelodic(t.sound)?' '+noteName(t.sound,t.options,t.notes?.[i]):''}`}
            aria-pressed={on} onClick={()=>{if(isMelodic(t.sound)){setMelodyId(t.sound.id);setMelodyStep(i)}update(t.sound.id,x=>({...x,steps:x.steps.map((v,j)=>j===i?!v:v)}))}}>
            {on&&isMelodic(t.sound)?noteName(t.sound,t.options,t.notes?.[i]):i+1}
          </button>)}
        </div>)}
      </div></div>
      {melody && <div className="fc-melody">
        <h2>MELODY EDITOR</h2>
        <div className="fc-melody-controls">
          <label className="fc-field"><span>Instrument</span><select value={melody.sound.id} onChange={e=>setMelodyId(e.target.value)}>{melodic.map(t=><option key={t.sound.id} value={t.sound.id}>{t.sound.name}</option>)}</select></label>
          <label className="fc-field"><span>Step</span><select value={melodyStep} onChange={e=>setMelodyStep(Number(e.target.value))}>{Array.from({length:16},(_,i)=><option key={i} value={i}>{i+1}{melody.steps[i]?' · active':''}</option>)}</select></label>
          <label className="fc-field"><span>Note (activates step)</span><select value={melody.notes?.[melodyStep]??0} onChange={e=>{
            const n=Number(e.target.value)
            update(melody.sound.id,t=>({...t,steps:t.steps.map((on,i)=>i===melodyStep?true:on),notes:Array.from({length:16},(_,i)=>i===melodyStep?n:t.notes?.[i]??0)}))
          }}>{NOTE_OFFSETS.map(n=><option key={n} value={n}>{noteName(melody.sound,melody.options,n)} ({n>0?'+':''}{n} st)</option>)}</select></label>
          <button onClick={()=>update(melody.sound.id,t=>({...t,steps:t.steps.map((on,i)=>i===melodyStep?true:on)}))}>ENABLE STEP</button>
        </div>
        <small>Note names include your instrument's mutation pitch. Each active step can play a different note.</small>
      </div>}
    </section>
    <section className="fc-panel">
      <div className="fc-heading"><h2>CHANNELS</h2>
        <div className="fc-actions"><small>{snapshot?'Saved sound snapshot':'Live SoundVault settings'}</small>{snapshot&&<button onClick={()=>{setSnapshot(false);setStatus('Using current SoundVault mutations in this draft.')}}>USE CURRENT VAULT</button>}</div>
      </div>
      <div className="fc-mixer">{tracks.map(t=><article key={t.sound.id} style={{borderTopColor:t.sound.color}}>
        <b>{t.sound.name}</b><small>{t.options.pitch} st · {t.options.cutoff} Hz · {t.options.duration}x</small>
        <Range name="VOL %" value={Math.round(t.volume*100)} onChange={n=>update(t.sound.id,x=>({...x,volume:n/100}))}/>
        <div className="fc-actions"><button aria-pressed={t.muted} onClick={()=>update(t.sound.id,x=>({...x,muted:!x.muted}))}>MUTE</button><button aria-pressed={t.solo} onClick={()=>update(t.sound.id,x=>({...x,solo:!x.solo}))}>SOLO</button></div>
      </article>)}</div>
    </section>
    <section className="fc-panel"><small>LIVE SIGNAL · PRE GLOBAL MUTE</small><h2>SPECTRUM</h2><canvas ref={canvas} width={768} height={120} aria-label="Live frequency spectrum"/></section>
    <CompositionLibrary ownerId={ownerId} active={active} playing={playing} name={name} onName={setName} projects={projects} selectedId={selectedId} ownerReady={ownerReady} canSave={canSave}
      status={status} error={error||libraryError} onSave={save} onNew={newBlank} onLoad={load} onDuplicate={duplicate} onDelete={remove}/>
    <footer>MAKE NOISE. / Saved compositions are stored locally for this guest.</footer>
  </div>
}
