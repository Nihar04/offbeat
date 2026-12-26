import { useState } from 'react'
import { REPORT_REASONS,REASON_LABELS,communityHref } from '../../online/communityModel'
import type { TargetKind,ReportReason } from '../../online/communityModel'
import { useCommunity } from '../../online/useCommunity'
import '../../styles/community.css'

type Props={owner:string;artistId:string;targetId:string;kind:TargetKind}
export default function CommunityControls({owner,artistId,targetId,kind}:Props){
  const c=useCommunity(owner)
  const [show,setShow]=useState(false),[why,setWhy]=useState<ReportReason>('other'),[details,setDetails]=useState('')
  const muted=c.state?.mutes.some(m=>m.artist_id===artistId)??false
  const receipt=c.state?.reports.find(r=>r.target_kind===kind&&r.target_id===targetId)
  return <section className="community-controls" aria-label="Community controls">
    <div className="social-panel-title"><h3>Community controls</h3><a className="community-link" href={communityHref()}>My community settings</a></div>
    {c.loading?<p className="social-subtle" role="status">Checking your preferences…</p>:c.loadError?
      <div className="social-error" role="alert">{c.loadError} <button className="social-button" type="button" onClick={c.reload}>Retry</button></div>:c.state&&<>
      {muted&&<p className="community-note">You muted this artist. They are hidden from your discovery, following and favorites lists. Direct links still work.</p>}
      <div className="social-actions">
        <button type="button" className="social-button" disabled={c.busy} onClick={()=>{if(muted||window.confirm('Mute this artist from your discovery, following and favorites lists? Existing follows and favorites are kept.'))c.mute(artistId,!muted)}}>{muted?'Unmute artist':'Mute artist'}</button>
        {receipt?<span className="community-state">Report {receipt.status==='pending'?'pending review':'reviewed'}</span>:
          <button type="button" className="social-button" disabled={c.busy} onClick={()=>setShow(x=>!x)} aria-expanded={show}>{show?'Cancel report':'Report '+kind}</button>}
      </div>
      {show&&!receipt&&<form className="social-fields community-form" onSubmit={e=>{e.preventDefault();if(window.confirm('Submit this private report for human review? Submit only genuine concerns.'))c.report(kind,targetId,why,details)}}>
        <label htmlFor="community-reason">Reason</label>
        <select id="community-reason" value={why} onChange={e=>setWhy(e.target.value as ReportReason)} disabled={c.busy}>
          {REPORT_REASONS.map(r=><option key={r} value={r}>{REASON_LABELS[r]}</option>)}
        </select>
        <label htmlFor="community-details">Optional context</label>
        <input id="community-details" value={details} onChange={e=>setDetails(e.target.value)} maxLength={240} disabled={c.busy} placeholder="Briefly explain the concern"/>
        <small>Visible to reviewers, not other players. Avoid personal contact details. Reports are not automatic takedowns.</small>
        <button className="social-button social-primary" disabled={c.busy} type="submit">Submit report</button>
      </form>}
    </>}
    {c.status&&<p className="social-success" role="status">{c.status}</p>}
    {c.error&&<p className="social-error" role="alert">{c.error} <button className="social-button" type="button" onClick={c.reload} disabled={c.busy}>Refresh settings</button></p>}
  </section>
}
