import { memo,useMemo,useState } from 'react'
import { analyzeDraft,briefMatches,CREATIVE_BRIEFS,libraryEvidence,labProgress,BRIEF_TOTAL } from '../../game/systems/creativeLab'
import type { Composition,StudioDraft } from '../../stores/studioProjects'
import { useLabBrief } from './useLabBrief'
import BriefCriteria from './BriefCriteria'
import '../../styles/creative-lab.css'

interface Props{
  ownerId:string|null;ownerReady:boolean;draft:StudioDraft;captured:readonly {soundId:string}[];
  projects:readonly Composition[]|null;libraryReady:boolean
}
function StudioChallengePanel({ownerId,ownerReady,draft,captured,projects,libraryReady}:Props){
  const [open,setOpen]=useState(false)
  return <section className="fc-panel lab-studio">
    <div className="fc-heading"><div><h2>Creative Challenge Lab</h2><p>Optional briefs that react to your saved arrangement and live draft.</p></div>
      <button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{open?'HIDE BRIEFS':'EXPLORE BRIEFS'}</button></div>
    {open&&<Expanded key={ownerId??'no-owner'} ownerId={ownerId} ownerReady={ownerReady} draft={draft} captured={captured} projects={projects} libraryReady={libraryReady}/>}
  </section>
}
const Expanded=memo(function Expanded({ownerId,ownerReady,draft,captured,projects,libraryReady}:Props){
  const b=useLabBrief(ownerId)
  const analysis=useMemo(()=>ownerReady?analyzeDraft(draft,captured.map(c=>c.soundId)):null,[draft,captured,ownerReady])
  const evidence=useMemo(()=>libraryEvidence(ownerId,ownerReady?ownerId:null,captured,libraryReady?projects:null),[ownerId,ownerReady,captured,projects,libraryReady])
  const matches=useMemo(()=>briefMatches(b.selected,evidence),[evidence,b.selected])
  const complete=useMemo(()=>labProgress(evidence),[evidence])
  return <div className="lab-studio-body">
    <div className="lab-studio-info">
      <div><span className="lab-kicker">DAILY BRIEF · {b.daily.date} UTC</span><h3>{b.daily.brief.title}</h3></div>
      <button type="button" disabled={!ownerReady} onClick={()=>b.choose(b.daily.brief.id,true)}>USE TODAY’S BRIEF</button>
    </div>
    <label className="lab-select"><span>Active brief</span><select value={b.selected.id} disabled={!ownerReady} onChange={e=>b.choose(e.target.value,true)}>{CREATIVE_BRIEFS.map(brief=><option key={brief.id} value={brief.id}>{brief.title}</option>)}</select></label>
    <div className="lab-studio-summary"><div><span className="lab-kicker">{b.selected.category}</span><h3>{b.selected.title}</h3><p>{b.selected.description}</p></div>
      <span className="lab-badge">{complete===null?'Library unavailable':complete+'/'+BRIEF_TOTAL+' briefs matched'}</span></div>
    <BriefCriteria brief={b.selected} analysis={analysis}/>
    {!ownerReady&&<p className="lab-warning">Waiting for the current guest and SoundVault. No draft is being evaluated.</p>}
    {ownerReady&&matches!==null&&<p className={matches.length?'lab-match-note':'lab-subtle'}>{matches.length?matches.length+' saved composition'+(matches.length===1?' matches':'s match')+' this brief.':'No saved composition matches this brief yet. Save a matching draft using the existing Composition Library to record a match.'}</p>}
    {matches===null&&ownerReady&&<p className="lab-warning">The saved library is unavailable. Live draft checks are separate.</p>}
    {b.message&&<p className="lab-subtle" role="status">{b.message}</p>}
    <p className="lab-subtle">Live checks are previews, not saved matches. Master/channel volume, mute and solo in the saved mixer affect these checks; global playback mute does not. No extra XP or credits.</p>
  </div>
})
export default memo(StudioChallengePanel)
