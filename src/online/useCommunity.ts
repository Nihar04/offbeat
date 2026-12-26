import { useEffect,useRef,useState } from 'react'
import { cloudClient } from './supabaseClient'
import { getCommunity,setMute,sendReport } from './communityApi'
import type { CommunityState,TargetKind,ReportReason } from './communityModel'
const reason=(e:unknown)=>e instanceof Error?e.message:'Community request failed.'
/** Caller keys the authenticated component by account identity. */
export function useCommunity(owner:string){
  const [state,setState]=useState<CommunityState|null>(null),[loading,setLoading]=useState(true)
  const [loadError,setLoadError]=useState(''),[error,setError]=useState(''),[status,setStatus]=useState('')
  const [busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0)
  const alive=useRef(false),lock=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{
    let active=true
    setLoading(true);setState(null);setLoadError('')
    void Promise.resolve().then(()=>getCommunity(cloudClient(),owner)).then(c=>{if(active)setState(c)})
      .catch(e=>{if(active)setLoadError(reason(e))}).finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[owner,refresh])
  function reload(){setState(null);setLoading(true);setRefresh(n=>n+1)}
  async function run(action:()=>Promise<string>){
    if(lock.current||loading)return
    lock.current=true;setBusy(true);setError('');setStatus('')
    try{
      const message=await action()
      if(alive.current){setStatus(message);reload()}
    }catch(e){if(alive.current)setError(reason(e))}
    finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  function mute(artist:string,value:boolean){
    void run(async()=>{await setMute(cloudClient(),owner,artist,value);return value?'Artist muted in your discovery lists.':'Artist unmuted.'})
  }
  function report(kind:TargetKind,target:string,why:ReportReason,details:string){
    void run(async()=>{const r=await sendReport(cloudClient(),owner,kind,target,why,details)
      return r.status==='pending'?'Report received for private review.':'A report for this content was already reviewed.'})
  }
  return {state,loading,loadError,error,status,busy,reload,mute,report}
}
