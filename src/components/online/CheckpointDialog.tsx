import { useEffect,useRef,useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Cloud, Download, Upload, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { cloudClient,onlineConfigured } from '../../online/supabaseClient'
import { readRemote,uploadRemote,deleteRemote } from '../../online/cloudCheckpoint'
import type { RemoteCheckpoint } from '../../online/cloudCheckpoint'
import { CHECKPOINT_LIMIT,RECOVERY_KEY,checkpointString,parseCheckpoint } from '../../online/checkpoint'
import type { Checkpoint } from '../../online/checkpoint'
import { JOURNAL_KEY } from '../../online/restoreJournal'
import { currentCheckpoint,installCheckpoint } from '../../online/localCheckpoint'
import { downloadBlob } from '../../utils/localDownload'
import '../../styles/online.css'

function Summary({value}:{value:Checkpoint}){
  return <div className="online-summary">
    <strong>{value.player.alias}</strong>
    <div><span>LVL {value.player.level}</span><span>{value.player.xp} XP</span><span>{value.player.credits} CR</span></div>
    <small>{value.player.completedMissions.length} missions · {value.captured.length} sounds · {value.projects.length} compositions · {value.player.relayMission.tuned.length}/3 Relay signals</small>
  </div>
}
const message=(cause:unknown)=>cause instanceof Error?cause.message:'Unable to complete the request. Try again.'
function exportCheckpoint(value:Checkpoint){
  downloadBlob(new Blob([checkpointString(value)],{type:'application/json'}),'OFFBEAT-checkpoint.json')
}

export default function CheckpointDialog({onClose}:{onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const fileInput=useRef<HTMLInputElement>(null)
  const alive=useRef(false),lock=useRef(false),owner=useRef<string|null>(null)
  const [busy,setBusy]=useState(false)
  const [restoring,setRestoring]=useState(false)
  const [recoveryBlocked,setRecoveryBlocked]=useState(false)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const [local,setLocal]=useState<Checkpoint|null>(null)
  const [localReady,setLocalReady]=useState(false)
  const [recovery,setRecovery]=useState<Checkpoint|null>(null)
  const [imported,setImported]=useState<Checkpoint|null>(null)
  const [user,setUser]=useState<User|null>(null)
  const [authReady,setAuthReady]=useState(!onlineConfigured)
  const [remote,setRemote]=useState<RemoteCheckpoint|null|undefined>(undefined)
  const [email,setEmail]=useState('')
  const [sentTo,setSentTo]=useState('')
  const [code,setCode]=useState('')
  function refreshLocal(){
    try{setLocal(currentCheckpoint());setLocalReady(true)}
    catch(cause){setLocalReady(false);setError(message(cause))}
    try{const raw=localStorage.getItem(RECOVERY_KEY);setRecovery(raw?parseCheckpoint(raw):null)}
    catch{setRecovery(null)}
  }
  useEffect(()=>{
    alive.current=true
    const d=dialog.current
    if(d&&!d.open)d.showModal()
    refreshLocal()
    const changed=(event:StorageEvent)=>{
      if(event.key===null||event.key==='offbeat-player-v1'||event.key==='offbeat-soundvault-v1'||event.key?.startsWith('offbeat-studio-v1:')){
        setLocalReady(false);setError('Local data changed in another tab. Close other OFFBEAT tabs and reload.')
      }
    }
    window.addEventListener('storage',changed)
    return()=>{alive.current=false;window.removeEventListener('storage',changed);if(d?.open)d.close()}
  },[])
  useEffect(()=>{
    if(!onlineConfigured)return
    try{
      const client=cloudClient()
      const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
        if(!alive.current)return
        const next=session?.user??null
        if(owner.current!== (next?.id??null)){owner.current=next?.id??null;setRemote(undefined);setSentTo('');setCode('')}
        setUser(next);setAuthReady(true)
      })
      return()=>subscription.unsubscribe()
    }catch(cause){setAuthReady(true);setError(message(cause))}
  },[])
  function ensureOwner(id:string){if(!alive.current||owner.current!==id)throw Error('Account changed. Refresh the cloud checkpoint.')}
  async function run(action:()=>Promise<void>|void){
    if(lock.current||restoring||recoveryBlocked)return
    lock.current=true;setBusy(true);setError('');setStatus('')
    try{await action()}
    catch(cause){if(alive.current){
      setError(message(cause))
      try{if(localStorage.getItem(JOURNAL_KEY)!==null)setRecoveryBlocked(true)}catch{/* the original error is displayed */}
    }}
    finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  function close(){if(!lock.current&&!restoring&&!recoveryBlocked)onClose()}
  function expectLocal(){
    if(!localReady)throw Error('Local checkpoint is unavailable. Reload before proceeding.')
    const current=currentCheckpoint(),expected=local?checkpointString(local):null
    if((current?checkpointString(current):null)!==expected)throw Error('Local data changed. Reload before proceeding.')
    return {current,expected}
  }
  function confirmRestore(next:Checkpoint){
    return window.confirm('Restore '+next.player.alias+' (level '+next.player.level+', '+next.player.xp+' XP) to this browser? '+(local?'Your currently active local save will be replaced. A local recovery copy will be kept. ':'No new guest will be created. ')+'The game will reload to the main menu. Close any other OFFBEAT tabs first.')
  }
  function restore(next:Checkpoint,expected:string|null){
    installCheckpoint(next,expected);setRestoring(true)
    window.location.reload()
  }
  function sendCode(){
    void run(async()=>{
      const target=email.trim()
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))throw Error('Enter a valid email address.')
      const {error:failure}=await cloudClient().auth.signInWithOtp({email:target,options:{shouldCreateUser:true}})
      if(failure)throw Error(failure.message)
      if(alive.current){setSentTo(target);setCode('');setStatus('Open the sign-in link in your inbox, or enter the code if your email includes one.')}
    })
  }
  function verifyCode(){
    void run(async()=>{
      if(!sentTo||!/^\d{6,10}$/.test(code.trim()))throw Error('Enter the numeric code from your email.')
      const {error:failure}=await cloudClient().auth.verifyOtp({email:sentTo,token:code.trim(),type:'email'})
      if(failure)throw Error(failure.message)
      if(alive.current){setCode('');setStatus('Account connected. Refresh your private checkpoint to begin.')}
    })
  }
  function refreshCloud(){
    void run(async()=>{
      if(!user)return
      const id=user.id;setRemote(undefined)
      const value=await readRemote(cloudClient(),id);ensureOwner(id);setRemote(value)
      setStatus(value?'Cloud checkpoint loaded.':'No cloud checkpoint yet.')
    })
  }
  function upload(){
    void run(async()=>{
      if(!user||remote===undefined)return
      const {current}=expectLocal()
      if(!current)throw Error('Create a guest before uploading.')
      if(!window.confirm(remote?'Replace cloud revision '+remote.revision+' ('+remote.snapshot.player.alias+') with your current local guest '+current.player.alias+'? This will overwrite that cloud checkpoint.':'Upload '+current.player.alias+' and its saved music and progress to your private account checkpoint?'))return
      const id=user.id,expected=remote
      try{
        const value=await uploadRemote(cloudClient(),id,current,expected);ensureOwner(id);setRemote(value);setStatus('Private cloud checkpoint saved.')
      }catch(cause){setRemote(undefined);throw cause}
    })
  }
  function restoreCloud(){
    void run(async()=>{
      if(!user||!remote)return
      const {expected}=expectLocal()
      if(!confirmRestore(remote.snapshot))return
      const id=user.id,reviewed=remote
      const fresh=await readRemote(cloudClient(),id);ensureOwner(id)
      if(!fresh||fresh.id!==reviewed.id||fresh.revision!==reviewed.revision){setRemote(fresh);throw Error('Cloud checkpoint changed. Review its latest revision before restoring.')}
      restore(fresh.snapshot,expected)
    })
  }
  function removeCloud(){
    void run(async()=>{
      if(!user||!remote||!window.confirm('Permanently delete this private cloud checkpoint? Your local game remains untouched.'))return
      const id=user.id
      try{await deleteRemote(cloudClient(),id,remote);ensureOwner(id);setRemote(null);setStatus('Cloud checkpoint deleted. Local progress unchanged.')}
      catch(cause){setRemote(undefined);throw cause}
    })
  }
  function signOut(){
    void run(async()=>{
      const {error:failure}=await cloudClient().auth.signOut({scope:'local'})
      if(failure)throw Error(failure.message)
      setStatus('Signed out. Your local guest and cloud backup remain unchanged.')
    })
  }
  const disabled=busy||restoring||recoveryBlocked
  return <dialog ref={dialog} className="online-dialog" aria-label="Account and checkpoints" onCancel={event=>{event.preventDefault();close()}}>
    <header className="online-header">
      <div><span><ShieldCheck size={14}/> PRIVATE CHECKPOINTS</span><h1>Account &amp; saves<span>.</span></h1></div>
      <button type="button" className="online-button" disabled={disabled} onClick={close} aria-label="Close account and saves"><X size={18}/> Close</button>
    </header>
    <div className="online-body" aria-busy={disabled}>
      <p>OFFBEAT plays locally. Connect an account to move your saved progress between devices, or use a checkpoint file without an account.</p>
      <section className="online-section">
        <h2>Local save</h2>
        {localReady?(local?<Summary value={local}/>:<p>No local guest yet.</p>):<p>Local data unavailable. Reload before restoring.</p>}
        <div className="online-actions">
          <button type="button" className="online-button" disabled={disabled||!localReady||!local} onClick={()=>void run(()=>{const {current}=expectLocal();if(current)exportCheckpoint(current);setStatus('Checkpoint download requested.')})}><Download size={16}/> Export local file</button>
          <button type="button" className="online-button" disabled={disabled||!localReady} onClick={()=>fileInput.current?.click()}><Upload size={16}/> Import file</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event=>{
            const file=event.target.files?.[0];event.target.value=''
            if(!file)return
            void run(async()=>{setImported(null);if(file.size>CHECKPOINT_LIMIT)throw Error('Checkpoint file is too large.');const next=parseCheckpoint(await file.text());if(alive.current)setImported(next)})
          }}/>
          {recovery&&<button type="button" className="online-button" disabled={disabled||!localReady} onClick={()=>{setImported(recovery);setError('');setStatus('Review the previous local save below.')}}>Review recovery copy</button>}
        </div>
        {imported&&<div className="online-review">
          <h3>Review incoming checkpoint</h3><Summary value={imported}/>
          <div className="online-actions">
            <button type="button" className="online-button online-primary" disabled={disabled||!localReady} onClick={()=>void run(()=>{const {expected}=expectLocal();if(confirmRestore(imported))restore(imported,expected)})}>Restore to device</button>
            <button type="button" className="online-button" disabled={disabled} onClick={()=>setImported(null)}>Cancel</button>
          </div>
        </div>}
      </section>
      <section className="online-section">
        <div className="online-section-title"><h2><Cloud size={18}/> Cloud checkpoint</h2><span>{user?'CONNECTED':onlineConfigured?'OPTIONAL':'NOT CONFIGURED'}</span></div>
        {!onlineConfigured?<p>Local checkpoints are available. Add the OFFBEAT Supabase settings from the setup guide to enable cloud saves.</p>:!authReady?<p>Checking session…</p>:!user?
          <form className="online-form" onSubmit={event=>{event.preventDefault();sentTo?verifyCode():sendCode()}}>
            {!sentTo?<><label htmlFor="offbeat-email">Email address</label><input id="offbeat-email" type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} required disabled={disabled} placeholder="you@example.com"/><button className="online-button online-primary" disabled={disabled} type="submit">Send sign-in email</button></>:
              <><p>Email sent to {sentTo}. Open its link to sign in. If it contains a numeric code instead, enter it below.</p><label htmlFor="offbeat-otp">Email sign-in code</label><input id="offbeat-otp" inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={10} onChange={event=>setCode(event.target.value.replace(/\D/g,''))} required disabled={disabled}/><button className="online-button online-primary" disabled={disabled} type="submit">Verify code</button><button type="button" className="online-button" disabled={disabled} onClick={()=>{setSentTo('');setCode('')}}>Change email / request new email</button></>}
          </form>:
          <>
            <p className="online-account">{user.email??'Signed-in account'}</p>
            <div className="online-actions"><button type="button" className="online-button" disabled={disabled} onClick={refreshCloud}><RefreshCw size={16}/> Refresh cloud</button><button type="button" className="online-button" disabled={disabled} onClick={signOut}>Sign out</button></div>
            {remote===undefined?<p>Refresh to review the current cloud checkpoint before making changes.</p>:remote?
              <><div className="online-meta">Revision {remote.revision} · {new Date(remote.updated_at).toLocaleString()}</div><Summary value={remote.snapshot}/></>:<p>No cloud checkpoint for this account.</p>}
            <div className="online-actions">
              <button type="button" className="online-button online-primary" disabled={disabled||remote===undefined||!local||!localReady} onClick={upload}>Upload local save</button>
              <button type="button" className="online-button" disabled={disabled||!remote||!localReady} onClick={restoreCloud}>Restore cloud save</button>
              {remote&&<><button type="button" className="online-button" disabled={disabled} onClick={()=>void run(()=>{ensureOwner(user.id);exportCheckpoint(remote.snapshot);setStatus('Cloud checkpoint download requested.')})}>Export cloud file</button><button type="button" className="online-button online-danger" disabled={disabled} onClick={removeCloud}>Delete cloud save</button></>}
            </div>
          </>}
      </section>
      {busy&&<p role="status">Working…</p>}
      {restoring&&<p role="status">Checkpoint restored. Reloading OFFBEAT…</p>}
      {recoveryBlocked&&<button type="button" className="online-button online-primary" onClick={()=>window.location.reload()}>Reload to recover the previous save</button>}
      {status&&<p className="online-status" role="status">{status}</p>}
      {error&&<p className="online-error" role="alert">{error}</p>}
    </div>
  </dialog>
}
