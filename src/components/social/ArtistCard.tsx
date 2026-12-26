import { SONIC_ARCHETYPES } from '../../game/systems/sonicDNA'
import { STYLE_LABELS,artistLink } from '../../online/socialModel'
import type { ArtistDraft,PublicArtist } from '../../online/socialModel'
export function ArtistIdentity({artist,large=false}:{artist:ArtistDraft;large?:boolean}){
  const initials=Array.from(artist.display_name.trim()||artist.handle||'?').slice(0,2).join('').toUpperCase()
  return <div className={'artist-identity'+(large?' artist-identity-large':'')}>
    <div className={'artist-avatar artist-avatar-'+artist.style} aria-hidden="true">{initials}</div>
    <div className="artist-name">
      <span className="artist-style">{STYLE_LABELS[artist.style]}</span>
      {large?<h1>{artist.display_name||'Display name'}</h1>:<h3>{artist.display_name||'Display name'}</h3>}
      <span className="artist-handle">@{artist.handle||'handle'}</span>
    </div>
  </div>
}
export function ArtistDNA({artist}:{artist:ArtistDraft}){
  const name=artist.dna_archetype?SONIC_ARCHETYPES[artist.dna_archetype].name:null
  if(!name)return null
  const {dna_rhythm:r,dna_melody:m,dna_texture:t}=artist
  return <div className="artist-dna">
    <div><small>SHARED SONIC DNA</small><strong>{name}</strong></div>
    {r!==null&&m!==null&&t!==null&&<>
      <div className="artist-spectrum" aria-label={r+'% rhythm, '+m+'% melody, '+t+'% texture'}>
        <span style={{width:r+'%',background:'#c6ff48'}}/><span style={{width:m+'%',background:'#a88bff'}}/><span style={{width:t+'%',background:'#48d8ff'}}/>
      </div>
      <div className="artist-spectrum-legend"><span>Rhythm {r}%</span><span>Melody {m}%</span><span>Texture {t}%</span></div>
    </>}
    <small>Artist-shared creative signature, not a ranked score.</small>
  </div>
}
export default function ArtistCard({artist,following,canFollow,busy,isOwn,onFollow}:{artist:PublicArtist;following:boolean;canFollow:boolean;busy:boolean;isOwn:boolean;onFollow:()=>void}){
  return <article className="artist-card">
    <ArtistIdentity artist={artist}/>
    {artist.bio&&<p className="artist-bio">{artist.bio}</p>}
    <ArtistDNA artist={artist}/>
    <div className="social-actions">
      <a className="social-button" href={artistLink(window.location.href,artist.artist_id)}>View artist</a>
      {isOwn?<span className="social-own">YOUR PROFILE</span>:canFollow&&<button className={'social-button'+(following?' social-following':'')} type="button" disabled={busy} onClick={onFollow}>{following?'Following · unfollow':'+ Follow'}</button>}
    </div>
  </article>
}
