import { useState } from 'react'
import type { OwnArtist,ArtistDraft } from '../../online/socialModel'
import { ARTIST_STYLES,STYLE_LABELS,blankArtist,cleanedDraft,emptyDNA,publicDNA,toDraft,artistLink } from '../../online/socialModel'
import { currentCheckpoint } from '../../online/localCheckpoint'
import { ArtistIdentity,ArtistDNA } from './ArtistCard'

export default function ArtistEditor({current,busy,onSave,onRemove,onRefresh}:{current:OwnArtist|null;busy:boolean;onSave:(draft:ArtistDraft,publish:boolean)=>void;onRemove:(erase:boolean)=>void;onRefresh:()=>void}){
  const [draft,setDraft]=useState<ArtistDraft>(()=>current?toDraft(current):blankArtist())
  const [error,setError]=useState('')
  function edit<K extends keyof ArtistDraft>(key:K,value:ArtistDraft[K]){setDraft(old=>({...old,[key]:value}));setError('')}
  function importDNA(){
    try{
      const local=currentCheckpoint()
      if(!local)throw Error('No local guest checkpoint. Create a guest, play, and Save & Exit first.')
      setDraft(d=>({...d,...publicDNA(local)}));setError('')
    }catch(cause){setError(cause instanceof Error?cause.message:'Local Sonic DNA not available.')}
  }
  function commit(publish:boolean){
    try{
      const next=cleanedDraft(draft)
      if(publish&&!window.confirm((current?.published?'Update':'Publish')+' @'+next.handle+'? Anyone, including signed-out visitors, can view your display name, handle, bio, style and optional shared Sonic DNA. Do not include personal contact information.'))return
      setError('');onSave(next,publish)
    }catch(cause){setError(cause instanceof Error?cause.message:'Invalid profile.')}
  }
  const share=current?.published?artistLink(window.location.href,current.artist_id):null
  return <div className="social-edit-layout">
    <section className="social-panel">
      <div className="social-panel-title"><h2>{current?'Edit artist profile':'Create artist profile'}</h2><span className={current?.published?'social-state published':'social-state'}>{current?.published?'PUBLIC':current?'PRIVATE DRAFT':'NOT CREATED'}</span></div>
      <p className="social-subtle">Only the fields you choose below are published. Your account email, guest save and compositions are never included.</p>
      <form className="social-fields" onSubmit={e=>{e.preventDefault();commit(!!current?.published)}}>
        <label htmlFor="artist-handle">Handle</label>
        <input id="artist-handle" autoComplete="off" maxLength={20} placeholder="midnightghost" value={draft.handle} disabled={busy} onChange={e=>edit('handle',e.target.value.toLowerCase())}/>
        <small>3–20 characters, start with a letter; letters, numbers, underscores.</small>
        <label htmlFor="artist-display-name">Display name</label>
        <input id="artist-display-name" autoComplete="off" maxLength={40} value={draft.display_name} disabled={busy} placeholder="Your artist name" onChange={e=>edit('display_name',e.target.value)}/>
        <label htmlFor="artist-bio">Bio <small>{draft.bio.length}/200</small></label>
        <input id="artist-bio" maxLength={200} value={draft.bio} disabled={busy} placeholder="What do you love creating?" onChange={e=>edit('bio',e.target.value)}/>
        <label htmlFor="artist-style">Creative style</label>
        <select id="artist-style" value={draft.style} disabled={busy} onChange={e=>edit('style',e.target.value as ArtistDraft['style'])}>{ARTIST_STYLES.map(s=><option key={s} value={s}>{STYLE_LABELS[s]}</option>)}</select>
        <section className="social-dna-choice">
          <h3>Optional Sonic DNA</h3>
          <p className="social-subtle">Share your local creative signature and three sound-family percentages. No recordings or performance scores are shared.</p>
          <div className="social-actions"><button className="social-button" type="button" disabled={busy} onClick={importDNA}>Use local Sonic DNA</button>
            {draft.dna_archetype!==null&&<button className="social-button" disabled={busy} type="button" onClick={()=>setDraft(d=>({...d,...emptyDNA()}))}>Remove DNA</button>}</div>
          {draft.dna_archetype!==null&&<ArtistDNA artist={draft}/>}
        </section>
        {error&&<p className="social-error" role="alert">{error}</p>}
        <div className="social-actions">
          {!current?.published&&<button className="social-button" type="submit" disabled={busy}>Save private draft</button>}
          <button className="social-button social-primary" type={current?.published?'submit':'button'} onClick={current?.published?undefined:()=>commit(true)} disabled={busy}>{current?.published?'Update public profile':'Publish profile'}</button>
        </div>
      </form>
      {!current&&<button type="button" className="social-button" disabled={busy} onClick={()=>{if(window.confirm('Refresh your profile and discard unsaved edits?'))onRefresh()}}>Refresh profile</button>}
      {current&&<div className="social-management">
        <div className="social-actions">
          {current.published&&<button className="social-button" type="button" disabled={busy} onClick={()=>{if(window.confirm('Hide this artist profile from the directory and public link? All public releases will become private and must be republished separately. Unsaved edits will be discarded.'))onRemove(false)}}>Unpublish</button>}
          <button type="button" className="social-button social-danger" disabled={busy} onClick={()=>{if(window.confirm('Delete this artist profile and its public link? Your account, private following list, cloud checkpoint and local game stay. Incoming follows, release copies and their favorites are removed. Original local compositions stay.'))onRemove(true)}}>Delete artist profile</button>

          <button type="button" className="social-button" disabled={busy} onClick={()=>{if(window.confirm('Refresh your profile and discard unsaved edits?'))onRefresh()}}>Refresh profile</button>
        </div>
        <small>Saved revision {current.revision} · {new Date(current.updated_at).toLocaleString()}</small>
      </div>}
    </section>
    <aside className="social-panel artist-preview">
      <h2>Public card preview</h2>
      <ArtistIdentity artist={draft}/>
      {draft.bio&&<p className="artist-bio">{draft.bio}</p>}
      <ArtistDNA artist={draft}/>
      <p className="social-subtle">{current?.published?'Unsaved edits are not public until you update.':'Your preview is private until you publish.'}</p>
      {share&&<a className="social-button" href={share}>View saved public profile</a>}
    </aside>
  </div>
}
