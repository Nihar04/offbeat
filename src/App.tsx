import { bootRecoveryError } from './online/restoreJournal'
import { lazy, Suspense } from 'react'
import LandingPage from './pages/LandingPage'
import { usePlayerStore } from './stores/playerStore'
import './styles/premium.css'
import './styles/accessibility.css'
import PreferenceBridge from './preferences/PreferenceBridge'
import AppErrorBoundary from './components/AppErrorBoundary'
const WorldPage=lazy(()=>import('./pages/WorldPage'))
const CreativeLabPage=lazy(()=>import('./pages/CreativeLabPage'))
const JourneyPage=lazy(()=>import('./pages/JourneyPage'))
const CommunityPage=lazy(()=>import('./pages/CommunityPage'))
const ReleasePage=lazy(()=>import('./pages/ReleasePage'))
const SocialPage=lazy(()=>import('./pages/SocialPage'))

function Routes() {
  const player = usePlayerStore(state => state.player)
  const inWorld = usePlayerStore(state => state.inWorld)
  if(bootRecoveryError)return <main className="online-recovery-block" role="alert"><h1>Save recovery required</h1><p>{bootRecoveryError}</p><button onClick={()=>window.location.reload()}>Retry recovery</button></main>
  const query=new URLSearchParams(window.location.search)
  if(query.get('lab')==='1')return <CreativeLabPage />
  if(query.get('journey')==='1')return <JourneyPage />
  if(query.get('community')==='1')return <CommunityPage />
  if(query.has('release')||query.get('releases')==='1'||query.has('releaseArtist'))return <ReleasePage releaseId={query.get('release')} artistId={query.get('releaseArtist')} />
  if(query.has('artist')||query.get('artists')==='1')return <SocialPage artistId={query.get('artist')} />
  return player && inWorld ? <WorldPage key={player.id} /> : <LandingPage />
}

export default function App(){
  return <AppErrorBoundary><PreferenceBridge/><Suspense fallback={<main className="app-recovery" role="status"><h1>Loading OFFBEAT…</h1><p>Opening your selected view.</p></main>}><Routes/></Suspense></AppErrorBoundary>
}
