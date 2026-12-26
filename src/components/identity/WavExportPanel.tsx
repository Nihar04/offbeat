import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { buildWavPlan, WAV_BAR_OPTIONS } from '../../audio/wavExport'
import type { WavBars } from '../../audio/wavExport'
import { renderOwnedComposition, verifyWavReceipt, compositionRevision } from '../../game/systems/compositionExport'
import type { WavReceipt } from '../../game/systems/compositionExport'
import type { Composition } from '../../stores/studioProjects'
import { safeDownloadName, downloadBlob } from '../../utils/localDownload'
import '../../styles/passport.css'

interface Props{ownerId:string;projects:readonly Composition[];playing?:boolean}
export default function WavExportPanel({ownerId,projects,playing=false}:Props){
  const id=useId()
  const [selected,setSelected]=useState('')
  const [bars,setBars]=useState<WavBars>(8)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [receipt,setReceipt]=useState<WavReceipt|null>(null)
  const active=useRef(false),generation=useRef(0),locked=useRef(false)
  useEffect(()=>{
    active.current=true
    return ()=>{active.current=false;generation.current++}
  },[])
  const owned=projects.filter(p=>p.ownerId===ownerId)
  const project=owned.find(p=>p.id===selected)??owned[0]
  const plan=useMemo(()=>{
    if(!project)return {seconds:0,error:''}
    try{return {seconds:buildWavPlan(project.draft,bars).renderDuration,error:''}}
    catch(cause){return {seconds:0,error:cause instanceof Error?cause.message:'Unable to render this composition.'}}
  },[project,bars])
  const ready=receipt&&receipt.ownerId===ownerId&&project&&receipt.projectId===project.id&&receipt.revision===compositionRevision(project)&&receipt.bars===bars?receipt:null
  async function render(){
    if(!project||locked.current||playing||plan.error)return
    locked.current=true;setBusy(true);setError('');setReceipt(null)
    const token=++generation.current
    try{
      const output=await renderOwnedComposition(ownerId,project.id,bars)
      if(active.current&&generation.current===token)setReceipt(output)
    }catch(cause){
      if(active.current&&generation.current===token)setError(cause instanceof Error?cause.message:'WAV rendering failed.')
    }finally{
      locked.current=false
      if(active.current&&generation.current===token)setBusy(false)
    }
  }
  function download(){
    if(!ready)return
    try{
      verifyWavReceipt(ready)
      downloadBlob(ready.blob,safeDownloadName(ready.name+'-'+ready.bars+'bars','wav'))
      setError('')
    }catch(cause){setReceipt(null);setError(cause instanceof Error?cause.message:'Unable to download the WAV.')}
  }
  return <section className="offbeat-wav" aria-label="Original music export">
    <div className="passport-section-heading"><h3>Export original music</h3><span>WAV / PCM 16</span></div>
    {!owned.length?<p>Save a composition in The Crib to render your own audio.</p>:<>
      <label htmlFor={id+'-project'}>Saved composition</label>
      <select id={id+'-project'} value={project?.id??''} disabled={busy} onChange={e=>{setSelected(e.target.value);setReceipt(null);setError('')}}>
        {owned.map(p=><option value={p.id} key={p.id}>{p.name} · {p.draft.bpm} BPM</option>)}
      </select>
      <label htmlFor={id+'-bars'}>Length</label>
      <select id={id+'-bars'} value={bars} disabled={busy} onChange={e=>{setBars(Number(e.target.value) as WavBars);setReceipt(null);setError('')}}>
        {WAV_BAR_OPTIONS.map(value=><option value={value} key={value}>{value} bars</option>)}
      </select>
      <p>44.1 kHz · 16-bit stereo PCM{plan.seconds>0?' · '+plan.seconds.toFixed(1)+' seconds including tails':''}. Uses saved notes, mutations and mixer—not unsaved edits or global mute.</p>
      {plan.error&&<p className="passport-error" role="status">{plan.error}</p>}
      {playing&&<p>Stop studio playback before rendering.</p>}
      <button type="button" className="passport-primary" disabled={busy||playing||!project||!!plan.error} onClick={()=>void render()}>{busy?'RENDERING LOCALLY…':'RENDER WAV'}</button>
      {busy&&<p role="status">Rendering in an offline audio context. You can close this panel; no file will download automatically.</p>}
      {ready&&<div className="wav-ready">
        <p role="status"><strong>WAV ready</strong> · {ready.seconds.toFixed(1)}s · {(ready.blob.size/1048576).toFixed(1)} MB{ready.peakLimited?' · peak protected':''}</p>
        <button type="button" className="passport-primary" onClick={download}>DOWNLOAD WAV</button>
      </div>}
      {error&&<p className="passport-error" role="alert">{error}</p>}
    </>}
  </section>
}
