import { useEffect,useRef,useState } from 'react'
import type { PassportSnapshot } from '../../game/systems/sonicPassport'
import { drawPassport } from '../../game/systems/passportArtwork'
import { usePlayerStore } from '../../stores/playerStore'
import { safeDownloadName,downloadBlob } from '../../utils/localDownload'

interface Props{ownerId:string;passport:PassportSnapshot}
export default function PassportShare({ownerId,passport}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [prepared,setPrepared]=useState<{snapshot:PassportSnapshot;file:File}|null>(null)
  const [error,setError]=useState('')
  const [sharing,setSharing]=useState(false)
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  useEffect(()=>{
    let live=true
    setPrepared(null);setError('')
    try{
      const element=canvas.current
      if(!element)throw new Error('Passport canvas unavailable.')
      drawPassport(element,passport)
      element.toBlob(blob=>{
        if(!live)return
        if(!blob){setError('Unable to prepare the PNG. Try reopening the passport.');return}
        try{setPrepared({snapshot:passport,file:new File([blob],safeDownloadName(passport.alias+'-SonicPassport','png'),{type:'image/png'})})}
        catch(cause){setError(cause instanceof Error?cause.message:'Unable to prepare the PNG file.')}
      },'image/png')
    }catch(cause){setError(cause instanceof Error?cause.message:'Unable to prepare the share card.')}
    return()=>{live=false}
  },[passport])
  const file=prepared && prepared.snapshot===passport?prepared.file:null
  const authorized=()=>{const state=usePlayerStore.getState();return state.inWorld&&state.player?.id===ownerId}
  let canShare=false
  try{canShare=!!file&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]})}
  catch{/* This browser may not support file sharing. Download stays available. */}
  function download(){
    if(!file||!authorized())return
    try{downloadBlob(file,file.name);setError('')}
    catch(cause){setError(cause instanceof Error?cause.message:'Unable to download the image.')}
  }
  async function share(){
    if(!file||!canShare||sharing||!authorized())return
    setSharing(true);setError('')
    try{await navigator.share({files:[file],title:'OFFBEAT Sonic Passport'})}
    catch(cause){
      if(mounted.current&&!(cause instanceof DOMException&&cause.name==='AbortError'))setError('Unable to open sharing. You can still download the PNG.')
    }finally{if(mounted.current)setSharing(false)}
  }
  return <section className="passport-share" aria-label="Shareable card">
    <canvas ref={canvas} role="img" aria-label={'Sonic Passport preview for '+passport.alias+'; level '+passport.level+', '+passport.missionCount+' missions, personal best '+passport.bestLabel}/>
    <div className="passport-share-actions">
      <button type="button" className="passport-primary" disabled={!file} onClick={download}>DOWNLOAD PNG</button>
      {canShare&&<button type="button" className="passport-secondary" disabled={sharing} onClick={()=>void share()}>{sharing?'SHARING…':'SHARE PNG'}</button>}
    </div>
    {!file&&!error&&<p role="status">Preparing your share card…</p>}
    <p>The exported image includes your alias, creative signature and progress shown above. It does not include your guest ID, credits, XP, composition names or private save data.</p>
    {error&&<p className="passport-error" role="alert">{error}</p>}
  </section>
}
