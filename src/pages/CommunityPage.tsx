import { useEffect,useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { ArrowLeft,AudioLines } from 'lucide-react'
import { cloudClient,onlineConfigured } from '../online/supabaseClient'
import { MUTE_LIMIT,REPORT_LIMIT,REASON_LABELS } from '../online/communityModel'
import { useCommunity } from '../online/useCommunity'
import '../styles/social.css'
import '../styles/community.css'

function AccountCommunity({owner}:{owner:string}){
  const c=useCommunity(owner)
  return <>
    <div className="social-actions"><button className="social-button" onClick={c.reload} disabled={c.busy||c.loading}>Refresh settings</button></div>
    {c.status&&<p className="social-success" role="status">{c.status}</p>}
    {c.error&&<p className="social-error" role="alert">{c.error}</p>}
    {c.loading?<p className="social-loading" role="status">Loading private settings…</p>:c.loadError?<p className="social-error" role="alert">{c.loadError}</p>:c.state&&<>
      <div className="community-grid">
        <section className="social-panel">
          <div className="social-panel-title"><h2>Muted artists</h2><span className="community-state">{c.state.mutes.length}/{MUTE_LIMIT}</span></div>
          <p>Artists you mute are hidden from artist discovery and following, release discovery and the following/favorites feeds. Your existing follows and favorites stay saved. Direct links remain accessible.</p>
          {!c.state.mutes.length&&<p>No muted artists. Use the controls on a public artist or release page to mute.</p>}
          <div className="community-list">{c.state.mutes.map(m=><div className="community-entry" key={m.artist_id}>
            <div>{m.handle?<><strong>{m.display_name}</strong><small>@{m.handle}</small></>:<><strong>Unavailable artist</strong><small>This profile is no longer publicly visible.</small></>}</div>
            <button className="social-button" disabled={c.busy} onClick={()=>c.mute(m.artist_id,false)}>Unmute</button>
          </div>)}</div>
        </section>
        <section className="social-panel">
          <div className="social-panel-title"><h2>My reports</h2><span className="community-state">{c.state.reports.length}/{REPORT_LIMIT}</span></div>
          <p>Your reports are private. Pending means awaiting review; reviewed does not disclose the decision. Content is not removed automatically.</p>
          {!c.state.reports.length&&<p>No reports submitted.</p>}
          <div className="community-list">{c.state.reports.map(r=><div className="community-entry" key={r.report_id}>
            <div><strong>{r.target_kind==='artist'?'Artist profile':'Release'} · {REASON_LABELS[r.reason]}</strong><small>{new Date(r.created_at).toLocaleString()}</small><small>Reference: {r.report_id}</small></div>
            <span className={'community-state'+(r.status==='pending'?' community-pending':'')}>{r.status==='pending'?'Pending':'Reviewed'}</span>
          </div>)}</div>
        </section>
      </div>
      <section className="social-panel">
        <h2>Publication status</h2>
        {c.state.held_artist||c.state.held_releases.length?<><p>A moderator placed the following content on hold. It is private and cannot be published until the hold is lifted. Local compositions and game saves are unaffected. You can update or delete the private content.</p>
          {c.state.held_artist&&<div className="community-entry"><strong>Artist profile · @{c.state.held_artist.handle}</strong><span className="community-state community-pending">On hold</span></div>}
          {c.state.held_releases.map(r=><div className="community-entry" key={r.release_id}><strong>{r.title}</strong><span className="community-state community-pending">On hold</span></div>)}
          <p>Contact the OFFBEAT project owner through the agreed test channel if you believe a hold is incorrect. Include the affected title or handle, not private account credentials.</p></>:
          <p>No moderation holds on your artist profile or release copies. This does not indicate whether a report has been submitted.</p>}
      </section>
    </>}
  </>
}
export default function CommunityPage(){
  const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(!onlineConfigured),[error,setError]=useState('')
  useEffect(()=>{
    if(!onlineConfigured)return
    let active=true
    try{
      const {data:{subscription}}=cloudClient().auth.onAuthStateChange((_event,session)=>{if(active){setUser(session?.user??null);setReady(true)}})
      return()=>{active=false;subscription.unsubscribe()}
    }catch(e){setError(e instanceof Error?e.message:'Account unavailable.');setReady(true);return()=>{active=false}}
  },[])
  return <main className="social-page">
    <header className="social-nav"><a className="social-brand" href={window.location.pathname}><AudioLines size={26}/> OFFBEAT<span>.</span></a><div className="social-nav-actions"><a className="social-button" href={window.location.pathname+'?artists=1'}>Artist network</a><a className="social-button" href={window.location.pathname+'?releases=1'}>Release network</a><a className="social-button" href={window.location.pathname}><ArrowLeft size={16}/> Back to game</a></div></header>
    <section className="social-shell">
      <header className="social-heading"><div><h1>Community settings<span>.</span></h1><p>Manage your private discovery preferences, reports and publication status.</p></div>
        <div className="social-account-box"><strong>{!onlineConfigured?'Offline':!ready?'Checking account…':user?user.email??'Connected':'Guest visitor'}</strong></div></header>
      {error&&<p className="social-error" role="alert">{error}</p>}
      {!onlineConfigured?<section className="social-panel"><h2>Online network is not configured</h2><p>Local play remains available.</p></section>:!ready?<p className="social-loading" role="status">Checking account…</p>:!user?<section className="social-panel"><h2>Sign in to manage your settings</h2><p>Use Account &amp; Checkpoints on the main menu. Public discovery remains available without an account.</p><a className="social-button" href={window.location.pathname}>Back to main menu</a></section>:<AccountCommunity key={user.id} owner={user.id}/>}
    </section>
    <footer className="social-footer">OFFBEAT / 1.0.0-beta.1 <span>Your preferences and reports are private from other players.</span></footer>
  </main>
}
