import { useEffect,useRef,useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { ArrowLeft, AudioLines, Search, Users } from 'lucide-react'
import { cloudClient,onlineConfigured } from '../online/supabaseClient'
import { ARTIST_STYLES,STYLE_LABELS,artistLink } from '../online/socialModel'
import type { ArtistDraft,ArtistFilters,ArtistStyle,OwnArtist,PublicArtist } from '../online/socialModel'
import { getArtist,getArtists,getMyArtist,saveArtist,removeArtist,getFollowing,changeFollowing,pruneFollowing } from '../online/socialApi'
import ArtistCard,{ArtistIdentity,ArtistDNA} from '../components/social/ArtistCard'
import CommunityControls from '../components/community/CommunityControls'
import { communityHref } from '../online/communityModel'
import ArtistEditor from '../components/social/ArtistEditor'
import '../styles/social.css'

type Tab='discover'|'following'|'profile'
const initialFilters:ArtistFilters={prefix:'',style:null,following:false}
const reason=(cause:unknown)=>cause instanceof Error?cause.message:'Unable to complete request.'
const directoryHref=()=>window.location.pathname+'?artists=1'

export default function SocialPage({artistId}:{artistId:string|null}){
  const [tab,setTab]=useState<Tab>('discover')
  const [user,setUser]=useState<User|null>(null)
  const [authReady,setAuthReady]=useState(!onlineConfigured)
  const [authError,setAuthError]=useState('')
  const ownerRef=useRef<string|null>(null),alive=useRef(false),mutationLock=useRef(false)
  const [mine,setMine]=useState<OwnArtist|null|undefined>(undefined)
  const [following,setFollowing]=useState<string[]|undefined>(undefined)
  const [accountRefresh,setAccountRefresh]=useState(0)
  const [privateError,setPrivateError]=useState('')
  const [status,setStatus]=useState('')
  const [actionError,setActionError]=useState('')
  const [busy,setBusy]=useState(false)
  const [input,setInput]=useState('')
  const [filters,setFilters]=useState<ArtistFilters>(initialFilters)
  const [cursors,setCursors]=useState<(string|null)[]>([null])
  const [rows,setRows]=useState<PublicArtist[]|null>(null)
  const [next,setNext]=useState<string|null>(null)
  const [artist,setArtist]=useState<PublicArtist|null|undefined>(undefined)
  const [publicError,setPublicError]=useState('')
  const [refresh,setRefresh]=useState(0)
  const owner=user?.id??null

  useEffect(()=>{
    alive.current=true
    if(!onlineConfigured)return()=>{alive.current=false}
    try{
      const client=cloudClient()
      const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
        if(!alive.current)return
        const id=session?.user.id??null
        if(id!==ownerRef.current){
          ownerRef.current=id;setMine(undefined);setFollowing(undefined);setPrivateError('');setStatus('');setActionError('')
          setRows(null);setNext(null);setTab('discover');setInput('');setFilters(initialFilters);setCursors([null])
        }
        setUser(session?.user??null);setAuthReady(true)
      })
      return()=>{alive.current=false;subscription.unsubscribe()}
    }catch(cause){setAuthError(reason(cause));setAuthReady(true);return()=>{alive.current=false}}
  },[])
  useEffect(()=>{
    if(!owner)return
    let active=true
    setPrivateError('');setMine(undefined);setFollowing(undefined)
    void Promise.resolve().then(()=>Promise.all([getMyArtist(cloudClient(),owner),getFollowing(cloudClient(),owner)])).then(([p,f])=>{
      if(active&&ownerRef.current===owner){setMine(p);setFollowing(f)}
    }).catch(cause=>{if(active&&ownerRef.current===owner)setPrivateError(reason(cause))})
    return()=>{active=false}
  },[owner,accountRefresh])
  useEffect(()=>{
    if(!onlineConfigured||!authReady||artistId!==null||tab==='profile')return
    let active=true
    setPublicError('');setRows(null);setNext(null)
    if(tab==='following'&&!owner){setRows([]);return}
    const actual:ArtistFilters={...filters,following:tab==='following'}
    void Promise.resolve().then(()=>getArtists(cloudClient(),actual,cursors[cursors.length-1],owner)).then(results=>{
      if(active&&ownerRef.current===owner){setRows(results.rows);setNext(results.next)}
    }).catch(cause=>{if(active){setRows([]);setPublicError(reason(cause))}})
    return()=>{active=false}
  },[artistId,tab,filters,cursors,owner,refresh,authReady])
  useEffect(()=>{
    if(!onlineConfigured||artistId===null)return
    let active=true
    setArtist(undefined);setPublicError('')
    void Promise.resolve().then(()=>getArtist(cloudClient(),artistId)).then(result=>{if(active)setArtist(result)}).catch(cause=>{if(active){setArtist(null);setPublicError(reason(cause))}})
    return()=>{active=false}
  },[artistId,refresh])
  function switchTab(t:Tab){setTab(t);setInput('');setFilters(initialFilters);setCursors([null]);setActionError('');setStatus('')}
  function search(){setFilters(old=>({...old,prefix:input.trim().toLowerCase()}));setCursors([null])}
  function style(s:string){setFilters(old=>({...old,style:s?s as ArtistStyle:null}));setCursors([null])}
  function ensureOwner(id:string){if(!alive.current||ownerRef.current!==id)throw Error('Account changed. Refresh before retrying.')}
  async function run(action:()=>Promise<void>){
    if(mutationLock.current)return
    mutationLock.current=true;setBusy(true);setStatus('');setActionError('')
    try{await action()}
    catch(cause){if(alive.current)setActionError(reason(cause))}
    finally{mutationLock.current=false;if(alive.current)setBusy(false)}
  }
  function onSave(draft:ArtistDraft,publish:boolean){
    void run(async()=>{
      if(!owner||mine===undefined)throw Error('Connect and refresh your profile first.')
      const id=owner
      const result=await saveArtist(cloudClient(),id,draft,mine,publish)
      ensureOwner(id);setMine(result);setStatus(publish?'Public profile saved.':'Private draft saved.');setRefresh(n=>n+1)
    })
  }
  function onRemove(erase:boolean){
    void run(async()=>{
      if(!owner||!mine)throw Error('No saved artist.')
      const id=owner,result=await removeArtist(cloudClient(),owner,mine,erase)
      ensureOwner(id);setMine(result);setStatus(erase?'Artist profile deleted. Your game and cloud checkpoint are unchanged.':'Artist profile hidden.')
      setRefresh(n=>n+1)
    })
  }
  function onFollow(id:string){
    void run(async()=>{
      if(!owner||following===undefined||mine===undefined)throw Error('Connect and refresh your account first.')
      if(id===mine?.artist_id)throw Error('Cannot follow your own artist profile.')
      const me=owner,want=!following.includes(id)
      const result=await changeFollowing(cloudClient(),me,id,want)
      ensureOwner(me);setFollowing(old=>old===undefined?old:result?[...new Set([...old,id])]:old.filter(x=>x!==id))
      setStatus(result?'Artist added to your private following list.':'Artist removed from your following list.')
      if(tab==='following'){setCursors([null]);setRefresh(n=>n+1)}
    })
  }
  function clearUnavailable(){
    void run(async()=>{
      if(!owner||following===undefined)return
      if(!window.confirm('Remove unavailable / private artists from your following list? Public follows remain.'))return
      const id=owner
      const list=await pruneFollowing(cloudClient(),id)
      ensureOwner(id);setFollowing(list);setCursors([null]);setRefresh(n=>n+1);setStatus('Unavailable follows removed.')
    })
  }
  const canFollow=!!owner&&following!==undefined&&mine!==undefined
  const share=artist?artistLink(window.location.href,artist.artist_id):''
  return <main className="social-page">
    <header className="social-nav">
      <a href={window.location.pathname} className="social-brand"><AudioLines size={26}/> OFFBEAT<span>.</span></a>
      <div className="social-nav-actions"><a href={communityHref()} className="social-button">Community</a><a href={window.location.pathname+"?releases=1"} className="social-button">Release network</a>{artistId!==null&&<a href={directoryHref()} className="social-button"><Users size={16}/> Artist network</a>}
        <a href={window.location.pathname} className="social-button"><ArrowLeft size={16}/> Back to game</a></div>
    </header>
    <section className="social-shell">
      {artistId===null?
        <><header className="social-heading"><div><span className="social-kicker">OFFBEAT / SOCIAL UNIVERSE</span><h1>Find your frequency<span>.</span></h1><p>Discover independent OFFBEAT identities. Follow artists and share your own creative signature.</p></div>
          <div className="social-account-box"><span className="social-kicker">ACCOUNT</span><strong>{!onlineConfigured?'Offline':!authReady?'Checking…':user?user.email??'Connected':'Guest visitor'}</strong>
            {!user&&authReady&&<small>To publish or follow, sign in using Account &amp; Checkpoints at the main menu.</small>}
            {user&&<small>Your public profile is separate from the account and private save.</small>}</div></header>
        <div className="social-tabs" aria-label="Artist network navigation">
          <button className={tab==='discover'?'active':''} onClick={()=>switchTab('discover')} type="button">Discover</button>
          <button className={tab==='following'?'active':''} onClick={()=>switchTab('following')} type="button" disabled={!owner}>Following{following?' · '+following.length:''}</button>
          <button className={tab==='profile'?'active':''} onClick={()=>switchTab('profile')} type="button" disabled={!owner}>My artist profile</button>
        </div></>:
        <header className="social-heading social-detail-heading"><div><span className="social-kicker">ARTIST NETWORK</span><p>Public artist profile</p></div>{user&&<small>Connected as {user.email??'account'}</small>}</header>}
      {!onlineConfigured?<section className="social-panel"><h2>Online network is not configured</h2><p>Local play still works. Use the Phase 9 Supabase settings to connect the artist network.</p></section>:
      <>
        {authError&&<p className="social-error" role="alert">{authError}</p>}
        {privateError&&owner&&<div className="social-error" role="alert">{privateError} <button className="social-button" type="button" onClick={()=>setAccountRefresh(n=>n+1)}>Refresh account</button></div>}
        {status&&<p className="social-success" role="status">{status}</p>}
        {actionError&&<p className="social-error" role="alert">{actionError}</p>}
        {artistId!==null?
          <>{publicError?<section className="social-panel"><p className="social-error" role="alert">{publicError}</p><button className="social-button" onClick={()=>setRefresh(n=>n+1)}>Retry</button></section>
          :artist===undefined?<p className="social-loading" role="status">Loading artist…</p>
          :artist===null?<section className="social-panel"><h2>Artist unavailable</h2><p>This profile may be private, deleted or the link is invalid.</p>
            {canFollow&&following?.includes(artistId)&&<button className="social-button" disabled={busy} onClick={()=>onFollow(artistId)}>Remove from following</button>}
            <a className="social-button" href={directoryHref()}>Explore artists</a></section>:
          <section className="social-panel artist-detail">
            <ArtistIdentity artist={artist} large/>
            {artist.bio&&<p className="artist-bio">{artist.bio}</p>}
            <ArtistDNA artist={artist}/>
            <div className="social-actions">
              {canFollow&&mine?.artist_id!==artist.artist_id&&<button className="social-button social-primary" type="button" disabled={busy} onClick={()=>onFollow(artist.artist_id)}>{following?.includes(artist.artist_id)?'Following · unfollow':'+ Follow artist'}</button>}
              {!user&&authReady&&<span className="social-subtle">Sign in at Account &amp; Checkpoints to follow.</span>}
              {mine?.artist_id===artist.artist_id&&<a className="social-button" href={directoryHref()}>Manage your artist profile</a>}
            </div>
            {owner&&mine!==undefined&&mine?.artist_id!==artist.artist_id&&<CommunityControls key={owner+":"+artist.artist_id} owner={owner} artistId={artist.artist_id} targetId={artist.artist_id} kind="artist"/>}
            <a className="social-button" href={window.location.pathname+"?releases=1&releaseArtist="+artist.artist_id}>Browse releases</a>
            <div className="artist-share"><label htmlFor="artist-link">Share profile</label><input id="artist-link" readOnly value={share} onFocus={e=>e.target.select()}/>
              <button className="social-button" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(share);setStatus('Profile link copied.')})} disabled={busy} type="button">Copy link</button></div>
            <small className="social-subtle">Localhost links work on your local server; deployed links can be shared with other visitors.</small>
          </section>}</>:
          tab==='profile'?
            mine===undefined?<p className="social-loading" role="status">{privateError?'Refresh account to load your profile.':'Loading your private profile…'}</p>:
            <ArtistEditor key={mine?mine.artist_id+':'+mine.revision:'new'} current={mine} busy={busy} onSave={onSave} onRemove={onRemove} onRefresh={()=>setAccountRefresh(n=>n+1)}/>:
          <>
            <form className="social-search" onSubmit={e=>{e.preventDefault();search()}}>
              <label className="social-search-input"><Search size={18}/><input aria-label="Search artist handles" placeholder="Search by @handle" maxLength={21} value={input} onChange={e=>setInput(e.target.value.replace(/^@/,''))}/></label>
              <button type="submit" className="social-button social-primary">Search</button>
              <select aria-label="Filter creative style" value={filters.style??''} onChange={e=>style(e.target.value)}><option value="">All styles</option>{ARTIST_STYLES.map(s=><option key={s} value={s}>{STYLE_LABELS[s]}</option>)}</select>
              <button type="button" className="social-button" onClick={()=>{setInput('');setFilters(initialFilters);setCursors([null]);setRefresh(n=>n+1);if(owner)setAccountRefresh(n=>n+1)}}>Refresh</button>
            </form>
            {tab==='following'&&<div className="social-follow-note"><p className="social-subtle">Only you can see your following list. Hidden or muted profiles are not displayed; a previously followed artist can reappear when published again.</p><button type="button" className="social-button" disabled={busy||following===undefined} onClick={clearUnavailable}>Remove unavailable follows</button></div>}
            {publicError?<p className="social-error" role="alert">{publicError}</p>:rows===null?<p className="social-loading" role="status">Loading artists…</p>:rows.length===0?
              <section className="social-panel"><h2>{tab==='following'?'No visible followed artists':'No artists found'}</h2><p>{filters.prefix||filters.style?'Try another handle or style.':tab==='following'?'Discover and follow an artist to start your list.':'Published artist profiles will appear here.'}</p></section>:
              <div className="artist-grid">{rows.map(a=><ArtistCard key={a.artist_id} artist={a} following={following?.includes(a.artist_id)??false} canFollow={canFollow} isOwn={mine?.artist_id===a.artist_id} busy={busy} onFollow={()=>onFollow(a.artist_id)}/>)}</div>}
            <div className="social-pagination">
              <button className="social-button" disabled={cursors.length<=1||rows===null} onClick={()=>setCursors(c=>c.slice(0,-1))}>Previous</button>
              <span>Page {cursors.length}</span>
              <button className="social-button" disabled={!next||rows===null} onClick={()=>{if(next)setCursors(c=>[...c,next])}}>Next</button>
            </div>
          </>}
      </>}
    </section>
    <footer className="social-footer">OFFBEAT / 1.0.0-beta.1 <span>Artist profiles are self-published, not verified rankings.</span></footer>
  </main>
}
