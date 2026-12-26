import { useState } from "react";
import {
  ArrowUpRight,
  AudioLines,
  Headphones,
  Globe,
  Compass,
  ShieldCheck,
  Settings,
  Radio,
  Users,
} from "lucide-react";

import SettingsDialog from "../components/settings/SettingsDialog";
import OnlineMenu from "../components/online/OnlineMenu";
import FrequencyOrb from "../components/FrequencyOrb";
import { usePlayerStore } from "../stores/playerStore";
import { replaceSavedGuest } from "../game/systems/guestSession";
import { STORY_MISSIONS } from "../game/systems/sonicPassport";
import "../styles/identity.css";
import "../styles/social.css";
import "../styles/landing.css";

export default function LandingPage() {
  const [alias, setAlias] = useState("");
  const [showEntry, setShowEntry] = useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);

  const player = usePlayerStore(state => state.player);
  const [error, setError] = useState("");
  const enterWorld = usePlayerStore(state => state.enterWorld);
  const resumeWorld = usePlayerStore(state => state.resumeWorld);

  function resume() {
    setError("");
    if (!resumeWorld()) setError("Unable to save your session. Check browser storage and try again.");
  }

  function createIdentity() {
    const clean = alias.trim();
    if (!clean) return;
    setError("");
    try {
      if (player) {
        if (!window.confirm("Start a new game? This replaces your current guest, missions, SoundVault, saved compositions and performance records. This cannot be undone.")) return;
        const result = replaceSavedGuest(player.id, clean);
        if (!result.ok) {
          setError("The previous save could not be replaced. Your current identity is unchanged.");
          return;
        }
        setAlias("");
        setShowEntry(false);
        if (result.warning) { setError(result.warning); return; }
        resume();
      } else if (!enterWorld(clean)) {
        setError("Unable to create a saved identity. Check browser storage and try again.");
      }
    } catch (cause) {
      console.error(cause);
      setError("Unable to start the game. Please check your browser storage and try again.");
    }
  }

  const storyCount = player ? STORY_MISSIONS.filter(m => player.completedMissions.includes(m.id)).length : 0;
  const menu = window.location.pathname;
  return (
    <main className="landing launch-page">
      <header className="launch-header">
        <div className="brand launch-brand">
          <AudioLines size={28} aria-hidden="true" />
          OFFBEAT<span>.</span>
        </div>
        <div className="launch-header-actions"><span className="launch-season"><span className="launch-status-dot" /> GENESIS / SEASON 00</span><button className="settings-button" type="button" onClick={()=>setSettingsOpen(true)}><Settings size={17} aria-hidden="true"/> Settings</button></div>
      </header>

      <section className="launch-hero" aria-label="Enter OFFBEAT">
        <div className="launch-content">
          <p className="launch-kicker"><Radio size={14} aria-hidden="true"/> EXPLORATION · MUSIC · IDENTITY</p>
          <h1>Make<br/><span>noise.</span></h1>
          <p className="launch-copy">Explore a city built around sound. Collect its frequencies, make your own music, and become part of its underground scene.</p>

          <div className="identity-entry launch-entry">
            {player && <section className="launch-save" aria-label="Saved identity">
              <div className="launch-save-top"><span className="launch-kicker">YOUR LOCAL SAVE</span><span className="launch-level">LVL {player.level}</span></div>
              <h2>{player.alias}</h2>
              <div className="launch-save-meter">
                <span>Story progress</span><strong>{storyCount}/{STORY_MISSIONS.length} missions</strong>
              </div>
              <progress value={storyCount} max={STORY_MISSIONS.length} aria-label="Story missions completed"/>
              <div className="launch-save-stats">
                <span><strong>{player.xp}</strong> XP</span>
                <span><strong>{player.credits}</strong> credits</span>
                <span><strong>{player.clubPerformance?.completedSets ?? 0}</strong> rated sets</span>
              </div>
            </section>}
            {!showEntry ? (
              <div className="launch-entry-actions">
                <button className="primary-button launch-primary" type="button" onClick={player ? resume : () => {setShowEntry(true);setError("");}}>
                  {player ? "Continue game" : "Enter the world"}
                  <ArrowUpRight size={22} aria-hidden="true"/>
                </button>
                {player && <button className="identity-secondary launch-secondary" type="button" onClick={() => {setShowEntry(true);setAlias("");setError("");}}>New game</button>}
              </div>
            ) : (
              <form className="entry-form" onSubmit={event => {event.preventDefault();createIdentity();}}>
                {player && <p className="identity-warning">Starting over replaces your existing local save. You will be asked to confirm before anything is deleted.</p>}
                <label htmlFor="alias">Choose your alias</label>
                <input id="alias" value={alias} onChange={event => setAlias(event.target.value)}
                  placeholder="e.g. MidnightGhost" maxLength={20} autoFocus required />
                <button className="primary-button launch-primary" type="submit" disabled={!alias.trim()}>
                  {player ? "Start new game" : "Create your identity"}
                  <ArrowUpRight size={20} aria-hidden="true"/>
                </button>
                <button className="identity-secondary launch-secondary" type="button" onClick={() => {setShowEntry(false);setAlias("");setError("");}}>Back</button>
              </form>
            )}
            {error && <p className="identity-warning" role="alert">{error}</p>}
          </div>
          <div className="launch-meta"><span><Globe size={15} aria-hidden="true"/> Free to play</span><span><Headphones size={15} aria-hidden="true"/> Headphones recommended</span></div>
        </div>

        <div className="launch-art">
          <div className="launch-art-orb"><FrequencyOrb /></div>
          <div className="launch-art-caption">
            <span>GENESIS</span>
            <strong>Find your frequency.</strong>
          </div>
        </div>
      </section>

      <nav className="launch-nav" aria-label="OFFBEAT features">
        <section className="launch-nav-section" aria-labelledby="launch-local">
          <div className="launch-nav-heading"><h2 id="launch-local">Your journey</h2><span>Local play</span></div>
          <a className="launch-link" href={menu+"?journey=1"}>
            <span className="launch-feature-icon"><Compass size={21} aria-hidden="true"/></span>
            <span><strong>Journey &amp; Field Guide</strong><small>Story progress, objectives and controls</small></span><ArrowUpRight className="launch-link-arrow" size={17} aria-hidden="true"/>
          </a>
          <a className="launch-link" href={menu+"?lab=1"}>
            <span className="launch-feature-icon"><Radio size={21} aria-hidden="true"/></span>
            <span><strong>Creative Challenge Lab</strong><small>Explore briefs and inspect saved compositions</small></span><ArrowUpRight className="launch-link-arrow" size={17} aria-hidden="true"/>
          </a>
          <div className="launch-account">
            <OnlineMenu />
            <small>Export or restore a local save. Connect an account for optional cloud checkpoints.</small>
          </div>
        </section>
        <section className="launch-nav-section" aria-labelledby="launch-network">
          <div className="launch-nav-heading"><h2 id="launch-network">The network</h2><span>Online</span></div>
          <a className="launch-link" href={menu+"?artists=1"}>
            <span className="launch-feature-icon launch-violet"><Users size={21} aria-hidden="true"/></span>
            <span><strong>Artist Network</strong><small>Discover profiles and follow artists</small></span><ArrowUpRight className="launch-link-arrow" size={17} aria-hidden="true"/>
          </a>
          <a className="launch-link" href={menu+"?releases=1"}>
            <span className="launch-feature-icon launch-violet"><AudioLines size={21} aria-hidden="true"/></span>
            <span><strong>Release Network</strong><small>Explore and preview public releases</small></span><ArrowUpRight className="launch-link-arrow" size={17} aria-hidden="true"/>
          </a>
          <a className="launch-link" href={menu+"?community=1"}>
            <span className="launch-feature-icon launch-violet"><ShieldCheck size={21} aria-hidden="true"/></span>
            <span><strong>Community settings</strong><small>Manage mutes, reports and publication status</small></span><ArrowUpRight className="launch-link-arrow" size={17} aria-hidden="true"/>
          </a>
        </section>
      </nav>

      {settingsOpen&&<SettingsDialog onClose={()=>setSettingsOpen(false)}/>}
      <footer className="launch-footer">
        <span>OFFBEAT / INDEPENDENT GAME PROJECT</span>
        <span>BETA BUILD 1.0.0-beta.1</span>
      </footer>
    </main>
  );
}
