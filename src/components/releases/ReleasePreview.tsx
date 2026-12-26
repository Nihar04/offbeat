import { useEffect,useRef,useState } from 'react'
import type { StudioDraft } from '../../stores/studioProjects'
import { renderWav } from '../../audio/wavExport'
export default function ReleasePreview({arrangement}:{arrangement:StudioDraft}){
  const [url,setUrl]=useState<string|null>(null),[busy,setBusy]=useState(false),[discarding,setDiscarding]=useState(false),[error,setError]=useState('')
  const audio=useRef<HTMLAudioElement>(null),blob=useRef<string|null>(null),token=useRef(0),alive=useRef(false)
  function revoke(){audio.current?.pause();if(blob.current){URL.revokeObjectURL(blob.current);blob.current=null}}
  useEffect(()=>{
    alive.current=true
    const pause=()=>{if(document.hidden)audio.current?.pause()}
    document.addEventListener('visibilitychange',pause)
    return()=>{alive.current=false;token.current++;revoke();document.removeEventListener('visibilitychange',pause)}
  },[])
  async function prepare(){
    if(busy||blob.current)return
    const job=++token.current;setBusy(true);setError('')
    try{
      const result=await renderWav(arrangement,4)
      if(!alive.current||token.current!==job)return
      blob.current=URL.createObjectURL(result.blob);setUrl(blob.current)
    }catch(e){if(alive.current&&token.current===job)setError(e instanceof Error?e.message:'Preview unavailable.')}
    finally{if(alive.current){setBusy(false);setDiscarding(false)}}
  }
  function close(){token.current++;revoke();setUrl(null);if(busy)setDiscarding(true);setError('')}
  return <section className="release-preview">
    <h3>Listening room</h3><p>Four bars of the artist’s published arrangement, including its saved mixer and timing. No autoplay.</p>
    {url?<audio ref={audio} src={url} controls preload="metadata" aria-label="Four-bar release preview"/>:null}
    <div className="social-actions">
      {!busy&&!url&&<button className="social-button social-primary" onClick={()=>void prepare()}>Prepare 4-bar preview</button>}
      {busy&&<span role="status" className="social-subtle">{discarding?'Discarding preview…':'Preparing preview…'}</span>}
      {(busy||url)&&<button className="social-button" onClick={close} disabled={discarding}>{busy?'Cancel':'Close preview'}</button>}
    </div>
    {error&&<p className="social-error" role="alert">{error}</p>}
  </section>
}
