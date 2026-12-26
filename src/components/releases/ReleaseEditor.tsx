import { useState } from 'react'
import type { StudioDraft } from '../../stores/studioProjects'
import type { OwnArtist } from '../../online/socialModel'
import type { OwnRelease } from '../../online/releaseModel'
import { cleanRelease,snapshotProject,releaseLink } from '../../online/releaseModel'
import { currentCheckpoint } from '../../online/localCheckpoint'
type Props={artist:OwnArtist;current:OwnRelease|null;busy:boolean;onSave:(title:string,description:string,arrangement:StudioDraft,publish:boolean)=>void;onRemove:(erase:boolean)=>void}
export default function ReleaseEditor({artist,current,busy,onSave,onRemove}:Props){
  const [title,setTitle]=useState(current?.title??''),[description,setDescription]=useState(current?.description??'')
  const [mix,setMix]=useState<StudioDraft|null>(current?.arrangement??null)
  const [projects,setProjects]=useState<{id:string;name:string}[]>([]),[project,setProject]=useState('')
  const [loaded,setLoaded]=useState(false),[error,setError]=useState('')
  function load(){
    try{
      const c=currentCheckpoint()
      setProjects(c?.projects.map(p=>({id:p.id,name:p.name}))??[]);setProject('');setLoaded(true);setError('')
    }catch(e){setError(e instanceof Error?e.message:'Local compositions unavailable.')}
  }
  function useProject(){
    try{
      if(mix&&!window.confirm('Replace this release arrangement copy with the selected saved composition? The original project is unchanged.'))return
      const c=currentCheckpoint(),next=snapshotProject(c,project),p=c?.projects.find(x=>x.id===project)
      setMix(next);if(!title.trim()&&p)setTitle(p.name);setError('')
    }catch(e){setError(e instanceof Error?e.message:'Could not copy this arrangement.')}
  }
  function commit(publish:boolean){
    try{
      if(!mix)throw Error('Choose a saved composition first.')
      if(publish&&!artist.published)throw Error('Publish your artist profile first.')
      const d=cleanRelease(title,description,mix)
      if(publish&&!window.confirm('Publish "'+d.title+'"? Anyone can listen to and inspect the copied audible arrangement. Continue only if you created it or have permission to share it. This does not publish your local project or private save.'))return
      setError('');onSave(d.title,d.description,d.arrangement,publish)
    }catch(e){setError(e instanceof Error?e.message:'Invalid release.')}
  }
  return <section className="social-panel">
    <div className="social-panel-title"><h2>{current?'Edit release':'Create release'}</h2><span className={'social-state'+(current?.published?' published':'')}>{current?.published?'PUBLIC':current?'PRIVATE DRAFT':'NEW DRAFT'}</span></div>
    <p>Copy a saved studio composition. The release contains only audible layers and timing, not the project ID, guest data or muted patterns.</p>
    <form className="social-fields" onSubmit={e=>{e.preventDefault();commit(!!current?.published)}}>
      <label htmlFor="release-title">Release title</label><input id="release-title" value={title} maxLength={64} disabled={busy} onChange={e=>setTitle(e.target.value)} placeholder="Name your release"/>
      <label htmlFor="release-description">Description (optional)</label><input id="release-description" value={description} maxLength={200} disabled={busy} onChange={e=>setDescription(e.target.value)} placeholder="Tell listeners about the arrangement"/>
      <div className="release-source">
        <h3>Arrangement copy</h3>
        {mix?<p className="release-metadata">{mix.bpm} BPM · {mix.tracks.length} audible layer{mix.tracks.length===1?'':'s'} · swing {mix.swing}%</p>:<p>No arrangement selected.</p>}
        <button className="social-button" type="button" disabled={busy} onClick={load}>Load local compositions</button>
        {loaded&&projects.length===0&&<p>Save a composition in the Studio and Save &amp; Exit first.</p>}
        {projects.length>0&&<><label htmlFor="release-project">Saved composition</label><select id="release-project" value={project} onChange={e=>setProject(e.target.value)} disabled={busy}><option value="">Select a composition</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button className="social-button" type="button" disabled={busy||!project} onClick={useProject}>Use saved composition</button></>}
      </div>
      {!artist.published&&<p className="social-subtle">Your artist profile is private. You can save drafts, but must publish the profile before publishing releases.</p>}
      {error&&<p className="social-error" role="alert">{error}</p>}
      <div className="social-actions">
        {!current?.published&&<button className="social-button" type="submit" disabled={busy||!mix}>Save private draft</button>}
        <button className="social-button social-primary" type={current?.published?'submit':'button'} onClick={current?.published?undefined:()=>commit(true)} disabled={busy||!mix||!artist.published}>{current?.published?'Update public release':'Publish release'}</button>
      </div>
    </form>
    {current&&<div className="social-management"><div className="social-actions">
      {current.published&&<><a className="social-button" href={releaseLink(window.location.href,current.release_id)}>View public release</a><button className="social-button" disabled={busy} onClick={()=>{if(window.confirm('Hide this release from public pages? Unsaved edits will be discarded.'))onRemove(false)}}>Unpublish</button></>}
      <button className="social-button social-danger" disabled={busy} onClick={()=>{if(window.confirm('Permanently delete this release copy and its link? The original Studio composition will remain.'))onRemove(true)}}>Delete release</button>
      </div><small>Revision {current.revision} · {new Date(current.updated_at).toLocaleString()}</small></div>}
  </section>
}
