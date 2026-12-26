import { useEffect,useRef,useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { ArrowLeft,AudioLines,Heart } from 'lucide-react'
import { cloudClient,onlineConfigured } from '../online/supabaseClient'
import { getMyArtist } from '../online/socialApi'
import type { OwnArtist } from '../online/socialModel'
import type { StudioDraft } from '../stores/studioProjects'
import { RELEASE_LIMIT,releaseLink } from '../online/releaseModel'
import type { OwnRelease,PublicRelease,ReleaseCard,ReleaseCursor,ReleaseMode } from '../online/releaseModel'
import { getRelease,listReleases,listOwnReleases,saveRelease,removeRelease,getFavorites,setFavorite,pruneFavorites } from '../online/releaseApi'
import CommunityControls from '../components/community/CommunityControls'
import { communityHref } from '../online/communityModel'
import ReleaseEditor from '../components/releases/ReleaseEditor'
import ReleasePreview from '../components/releases/ReleasePreview'
import '../styles/social.css'
import '../styles/release.css'
type Tab=ReleaseMode|'mine'
const reason=(e:unknown)=>e instanceof Error?e.message:'Request failed. Try again.'
const hub=()=>window.location.pathname+'?releases=1'
const artistHref=(id:string)=>window.location.pathname+'?artist='+encodeURIComponent(id)
export default function ReleasePage({releaseId,artistId}:{releaseId:string|null;artistId:string|null}){
  const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(!onlineConfigured)
  const [tab,setTab]=useState<Tab>('discover')
  const [artist,setArtist]=useState<OwnArtist|null|undefined>(undefined)
  const [mine,setMine]=useState<OwnRelease[]|undefined>(undefined)
  const [favorites,setFavorites]=useState<string[]|undefined>(undefined)
  const [selected,setSelected]=useState<string|null>(null),[accountRefresh,refreshAccount]=useState(0)
  const [cursors,setCursors]=useState<(ReleaseCursor|null)[]>([null]),[next,setNext]=useState<ReleaseCursor|null>(null)
  const [rows,setRows]=useState<ReleaseCard[]|null>(null),[detail,setDetail]=useState<PublicRelease|null|undefined>(undefined)
  const [refresh,setRefresh]=useState(0),[privateError,setPrivateError]=useState(''),[publicError,setPublicError]=useState('')
  const [actionError,setActionError]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  const ownerRef=useRef<string|null>(null),alive=useRef(false),lock=useRef(false)
  const owner=user?.id??null
  useEffect(()=>{
    alive.current=true
    if(!onlineConfigured)return()=>{alive.current=false}
    try{
      const {data:{subscription}}=cloudClient().auth.onAuthStateChange((_event,session)=>{
        if(!alive.current)return
        const id=session?.user.id??null
        if(id!==ownerRef.current){
          ownerRef.current=id;setArtist(undefined);setMine(undefined);setFavorites(undefined);setSelected(null)
          setPrivateError('');setActionError('');setStatus('');setRows(null);setNext(null);setTab('discover');setCursors([null])
        }
        setUser(session?.user??null);setReady(true)
      })
      return()=>{alive.current=false;subscription.unsubscribe()}
    }catch(e){setActionError(reason(e));setReady(true);return()=>{alive.current=false}}
  },[])
  useEffect(()=>{
    if(!owner)return
    let active=true
    setPrivateError('');setArtist(undefined);setMine(undefined);setFavorites(undefined)
    void Promise.resolve().then(()=>Promise.all([getMyArtist(cloudClient(),owner),listOwnReleases(cloudClient(),owner),getFavorites(cloudClient(),owner)])).then(([a,m,f])=>{
      if(active&&ownerRef.current===owner){
        if(m.some(r=>r.artist_id!==a?.artist_id))throw Error('Release ownership mismatch.')
        setArtist(a);setMine(m);setFavorites(f);setSelected(s=>m.some(r=>r.release_id===s)?s:null)
      }
    }).catch(e=>{if(active&&ownerRef.current===owner)setPrivateError(reason(e))})
    return()=>{active=false}
  },[owner,accountRefresh])
  useEffect(()=>{
    if(!onlineConfigured||!ready||releaseId!==null||tab==='mine')return
    let active=true;setRows(null);setNext(null);setPublicError('')
    if(tab!=='discover'&&!owner){setRows([]);return}
    void Promise.resolve().then(()=>listReleases(cloudClient(),tab,owner,artistId,cursors[cursors.length-1])).then(p=>{
      if(active&&ownerRef.current===owner){setRows(p.rows);setNext(p.next)}
    }).catch(e=>{if(active){setRows([]);setPublicError(reason(e))}})
    return()=>{active=false}
  },[releaseId,artistId,tab,owner,cursors,refresh,ready])
  useEffect(()=>{
    if(!onlineConfigured||releaseId===null)return
    let active=true;setDetail(undefined);setPublicError('')
    void Promise.resolve().then(()=>getRelease(cloudClient(),releaseId)).then(r=>{if(active)setDetail(r)}).catch(e=>{if(active){setDetail(null);setPublicError(reason(e))}})
    return()=>{active=false}
  },[releaseId,refresh])
  function update(){setRows(null);setNext(null);setCursors([null]);setDetail(undefined);setRefresh(n=>n+1)}
  function switchTab(t:Tab){if(tab===t)return;if(tab==='mine'&&!window.confirm('Leave the editor? Unsaved changes will be lost.'))return;setRows(null);setNext(null);setCursors([null]);setTab(t);setStatus('');setActionError('')}
  async function run(action:()=>Promise<void>){
    if(lock.current)return
    lock.current=true;setBusy(true);setActionError('');setStatus('')
    const account=ownerRef.current
    try{await action()}catch(e){if(alive.current&&ownerRef.current===account)setActionError(reason(e))}
    finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  function guard(id:string){if(!alive.current||ownerRef.current!==id)throw Error('Account changed. Refresh before retrying.')}
  const current=mine?.find(r=>r.release_id===selected)??null
  function onSave(title:string,description:string,arrangement:StudioDraft,publish:boolean){
    void run(async()=>{
      if(!owner||!artist||!mine)throw Error('Refresh your account first.')
      const r=await saveRelease(cloudClient(),owner,artist.artist_id,current,title,description,arrangement,publish)
      guard(owner);setMine(old=>[r,...(old??[]).filter(x=>x.release_id!==r.release_id)]);setSelected(r.release_id)
      setStatus(publish?'Release published.':'Private release draft saved.');update()
    })
  }
  function onRemove(erase:boolean){
    void run(async()=>{
      if(!owner||!current)throw Error('No selected release.')
      const r=await removeRelease(cloudClient(),owner,current,erase)
      guard(owner);setMine(old=>[...(r?[r]:[]),...(old??[]).filter(x=>x.release_id!==current.release_id)])
      if(!r){setSelected(null);setFavorites(old=>old?.filter(x=>x!==current.release_id))}
      setStatus(erase?'Release deleted. Local composition unchanged.':'Release hidden.');update()
    })
  }
  function toggle(id:string){
    void run(async()=>{
      if(!owner||!favorites)throw Error('Connect and refresh your account first.')
      const save=!favorites.includes(id);await setFavorite(cloudClient(),owner,id,save);guard(owner)
      setFavorites(old=>old===undefined?old:save?[...new Set([...old,id])]:old.filter(x=>x!==id));setStatus(save?'Added to private favorites.':'Removed from favorites.')
      if(releaseId===null&&tab==='favorites')update()
    })
  }
  function prune(){
    void run(async()=>{
      if(!owner||!window.confirm('Remove unavailable releases from your private favorites?'))return
      const f=await pruneFavorites(cloudClient(),owner);guard(owner);setFavorites(f);update();setStatus('Unavailable favorites removed.')
    })
  }
  function changeSelection(id:string|null){
    if(id===selected)return
    if(window.confirm('Switch release? Unsaved editor changes will be lost.'))setSelected(id)
  }
  const favoriteButton=(id:string)=>owner&&favorites!==undefined?<button className={'social-button'+(favorites.includes(id)?' social-following':'')} disabled={busy} onClick={()=>toggle(id)}><Heart size={15} fill={favorites.includes(id)?'currentColor':'none'}/>{favorites.includes(id)?'Favorited · remove':'Favorite'}</button>:null
  const share=detail?releaseLink(window.location.href,detail.release_id):''
  return <main className="social-page release-page">
    <header className="social-nav"><a className="social-brand" href={window.location.pathname}><AudioLines size={26}/> OFFBEAT<span>.</span></a><div className="social-nav-actions"><a className="social-button" href={communityHref()}>Community</a>
      <a className="social-button" href={window.location.pathname+'?artists=1'}>Artist network</a><a className="social-button" href={window.location.pathname}><ArrowLeft size={16}/> Back to game</a>
    </div></header>
    <section className="social-shell">
      <header className="social-heading"><div><h1>{releaseId?'Listening room':'Release network'}<span>.</span></h1><p>{releaseId?'Listen to a published artist arrangement.':'Discover releases, follow your favorite artists and share your saved studio work.'}</p></div>
        <div className="social-account-box"><strong>{!onlineConfigured?'Offline':!ready?'Checking account…':user?user.email??'Connected':'Guest visitor'}</strong>{!owner&&ready&&<small>Sign in through Account &amp; Checkpoints to release or favorite.</small>}</div></header>
      {!onlineConfigured?<section className="social-panel"><h2>Online network is not configured</h2><p>Your local game still works. Use your existing Phase 9 Supabase configuration.</p></section>:<>
      {privateError&&owner&&<p className="social-error" role="alert">{privateError} <button className="social-button" onClick={()=>refreshAccount(n=>n+1)} disabled={busy}>Refresh account</button></p>}
      {actionError&&<p className="social-error" role="alert">{actionError}</p>}{status&&<p className="social-success" role="status">{status}</p>}
      {releaseId!==null?<><div className="social-actions"><a className="social-button" href={hub()}>All releases</a><button className="social-button" onClick={update}>Refresh release</button></div>
        {publicError?<p className="social-error" role="alert">{publicError}</p>:detail===undefined?<p role="status" className="social-loading">Loading release…</p>:detail===null?<section className="social-panel"><h2>Release unavailable</h2><p>The release may be private, deleted or the link invalid.</p>{favorites?.includes(releaseId)&&favoriteButton(releaseId)}</section>:
          <section className="social-panel release-detail"><div className="release-art"><AudioLines size={48}/></div><h2>{detail.title}</h2><a className="release-artist" href={artistHref(detail.artist_id)}>{detail.artist_name} · @{detail.artist_handle}</a>
            {detail.description&&<p>{detail.description}</p>}<p className="release-metadata">{detail.bpm} BPM · {detail.layers} audible layer{detail.layers===1?'':'s'} · {new Date(detail.published_at).toLocaleDateString()}</p>
            {owner&&artist!==undefined&&artist?.artist_id!==detail.artist_id&&<CommunityControls key={owner+":"+detail.release_id+":"+refresh} owner={owner} artistId={detail.artist_id} targetId={detail.release_id} kind="release"/>}
            <ReleasePreview key={detail.release_id+':'+refresh} arrangement={detail.arrangement}/>
            <div className="social-actions">{favoriteButton(detail.release_id)}<a className="social-button" href={hub()+'&releaseArtist='+detail.artist_id}>More from this artist</a></div>
            <div className="artist-share"><label htmlFor="release-link">Share release</label><input id="release-link" readOnly value={share} onFocus={e=>e.target.select()}/><button className="social-button" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(share);if(alive.current)setStatus('Release link copied.')})}>Copy link</button></div>
            <small className="social-subtle">Shared arrangements are public and inspectable. Localhost links work only on the corresponding local server.</small></section>}</>:
        <>
          <div className="social-tabs" aria-label="Release network navigation">{(['discover','following','favorites','mine'] as Tab[]).map(t=><button key={t} className={tab===t?'active':''} disabled={busy||(t!=='discover'&&!owner)} onClick={()=>switchTab(t)}>{t==='discover'?'Discover':t==='following'?'Following feed':t==='favorites'?'Favorites':'My releases'}</button>)}</div>
          {tab==='mine'?<>
            <div className="social-actions"><button className="social-button" disabled={busy} onClick={()=>{if(window.confirm('Refresh your releases and discard unsaved edits?'))refreshAccount(n=>n+1)}}>Refresh account &amp; releases</button><a className="social-button" href={window.location.pathname+'?artists=1'}>Manage artist profile</a></div>
            {artist===undefined||mine===undefined?<p role="status" className="social-loading">{privateError?'Refresh your account to continue.':'Loading your releases…'}</p>:!artist?<section className="social-panel"><h2>Create your artist profile first</h2><p>My artist profile in the Artist Network allows you to create a private profile or publish your identity.</p></section>:
            <div className="release-edit-layout"><aside className="social-panel"><div className="social-panel-title"><h2>Your releases</h2><span className="social-subtle">{mine.length}/{RELEASE_LIMIT}</span></div>
              <button className="social-button social-primary" disabled={busy||mine.length>=RELEASE_LIMIT} onClick={()=>changeSelection(null)}>New release</button>
              {mine.map(r=><button key={r.release_id} className={'release-select'+(selected===r.release_id?' active':'')} disabled={busy} onClick={()=>changeSelection(r.release_id)}><strong>{r.title}</strong><small>{r.published?'Public':'Private'} · {r.bpm} BPM</small></button>)}
              {!mine.length&&<p>No releases yet.</p>}</aside>
              {current||mine.length<RELEASE_LIMIT?<ReleaseEditor key={artist.artist_id+':'+(current?current.release_id+':'+current.revision:'new')} artist={artist} current={current} busy={busy} onSave={onSave} onRemove={onRemove}/>:<section className="social-panel"><h2>Release limit reached</h2><p>Select a release to manage it.</p></section>}
            </div>}
          </>:<>
            <div className="social-actions"><button className="social-button" onClick={()=>{update();if(owner)refreshAccount(n=>n+1)}} disabled={busy}>Refresh</button>{artistId&&<a className="social-button" href={hub()}>Clear artist filter</a>}
              {tab==='favorites'&&<button className="social-button" disabled={busy||favorites===undefined} onClick={prune}>Remove unavailable favorites</button>}</div>
            {tab==='favorites'&&<p className="social-subtle">Only you can see your favorites. Hidden/deleted releases and releases from muted artists do not appear in the list.</p>}
            {tab==='following'&&<p className="social-subtle">Releases from unmuted artists you follow, newest first. Follow artists in the Artist Network.</p>}
            {publicError?<p className="social-error" role="alert">{publicError}</p>:rows===null?<p role="status" className="social-loading">Loading releases…</p>:!rows.length?<section className="social-panel"><h2>No visible releases</h2><p>{tab==='following'?'Follow published artists to populate your feed.':tab==='favorites'?'Favorite a release to save it here.':'Published releases will appear here.'}</p></section>:
              <div className="release-grid">{rows.map(r=><article className="social-panel release-card" key={r.release_id}><div className="release-art"><AudioLines size={31}/></div>
                <h2>{r.title}</h2><a className="release-artist" href={artistHref(r.artist_id)}>@{r.artist_handle}</a>{r.description&&<p>{r.description}</p>}
                <p className="release-metadata">{r.bpm} BPM · {r.layers} layer{r.layers===1?'':'s'}</p><div className="social-actions"><a className="social-button social-primary" href={releaseLink(window.location.href,r.release_id)}>Listen</a>{favoriteButton(r.release_id)}</div></article>)}</div>}
            <div className="social-pagination"><button className="social-button" disabled={busy||cursors.length<=1||rows===null} onClick={()=>{setRows(null);setNext(null);setCursors(c=>c.slice(0,-1))}}>Previous</button><span>Page {cursors.length}</span><button className="social-button" disabled={busy||!next||rows===null} onClick={()=>{if(next){setRows(null);setCursors(c=>[...c,next]);setNext(null)}}}>Next</button></div>
          </>}
        </>}
      </>}
    </section><footer className="social-footer">OFFBEAT / 1.0.0-beta.1 <span>Releases are self-published by artists.</span></footer>
  </main>
}
