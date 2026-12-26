import { useEffect, useRef, useState } from "react";

import {
  AudioLines,
  LogOut,
  MapPin,
  RadioTower,
  Volume2,
  VolumeX,
  CheckCircle2,
  Navigation,
  Keyboard,
  Zap,
  Users,
  Compass,
  Settings,
} from "lucide-react";

import SettingsDialog from "../components/settings/SettingsDialog";
import JourneyHud from "../components/journey/JourneyHud";
import JourneyGuide from "../components/journey/JourneyGuide";
import { deriveJourney, routeForArea } from "../game/systems/journey";
import { useSoundStore } from "../stores/soundStore";

import GameCanvas from "../game/GameCanvas";
import Minimap from "../components/Minimap";
import CitizenDialogue from "../components/CitizenDialogue";
import TouchControls from "../components/TouchControls";
import SoundHunting from "../components/SoundHunting";
import SoundVault from "../components/SoundVault";
import CribMinimap from "../components/studio/CribMinimap";
import ClubMinimap from "../components/club/ClubMinimap";
import ClubSoundcheck from "../components/club/ClubSoundcheck";
import ClubCrowdPanel from "../components/club/ClubCrowdPanel";
import ClubRatingPanel from "../components/club/ClubRatingPanel";
import ClubCheckIn from "../components/club/ClubCheckIn";
import NightMissionCard from "../components/club/NightMissionCard";
import SonicDNACard from "../components/identity/SonicDNACard";
import SonicPassport from "../components/identity/SonicPassport";
import RelayMinimap from "../components/relay/RelayMinimap";
import RelayMissionCard from "../components/relay/RelayMissionCard";
import RelaySignalDialog from "../components/relay/RelaySignalDialog";
import RelayConsole from "../components/relay/RelayConsole";
import { RELAY_ENTRANCE, RELAY_EXIT, RELAY_CONSOLE, relaySignalAt, relaySignal } from "../game/systems/relayLayout";
import type { RelaySignalId } from "../game/systems/relayLayout";
import { relayUnlocked, RELAY_MISSION_ID, RELAY_REWARD_XP, RELAY_REWARD_CR } from "../game/systems/relayMission";
import { NIGHT_MISSION_ID, NIGHT_REWARD_XP, NIGHT_REWARD_CR } from "../game/systems/nightMission";
import { abortRating, resetRating } from "../game/systems/clubRatingSession";
import { CLUB_ENTRANCE, canEnterUnderground } from "../game/systems/clubLayout";
import StudioOverlay from "../components/studio/StudioOverlay";
import PerformanceStation from "../components/studio/PerformanceStation";
import StudioMissionCard from "../components/studio/StudioMissionCard";
import { STUDIO_MISSION_ID, STUDIO_REWARD_XP, STUDIO_REWARD_CR } from "../game/systems/studioMission";
import { studioTransport } from "../audio/studioTransport";
import { clubTransport } from "../audio/clubTransport";
import type { WorldArea } from "../game/systems/worldEvents";
import { sampleEngine } from "../audio/sampleEngine";
import { CITIZENS, getCitizen } from "../game/entities/citizens";

import type { Citizen } from "../game/entities/citizens";

import type { WorldLocation } from "../game/scenes/GenesisScene";

import { publishSoundPulse, resetTouchMovement, worldInput, canUseWorldKeyboard, focusGameView, worldControlsBlocked } from "../game/systems/worldEvents";

import { soundEngine } from "../audio/soundEngine";
import { usePlayerStore } from "../stores/playerStore";

import "../styles/world.css";
import "../styles/journey.css";

export default function WorldPage() {
  const player = usePlayerStore((state) => state.player);
  const vaultOwner = useSoundStore(s=>s.ownerId);
  const captured = useSoundStore(s=>s.captured);
  const [showWaypoint,setShowWaypoint]=useState(true);

  const leaveWorld = usePlayerStore((state) => state.leaveWorld);

  const completeMission = usePlayerStore((state) => state.completeMission);

  const meetCitizen = usePlayerStore((state) => state.meetCitizen);

  const discoverLocation = usePlayerStore((state) => state.discoverLocation);

  const [nearby, setNearby] = useState<WorldLocation | null>(null);

  const [citizen, setCitizen] = useState<Citizen | null>(null);

  const [message, setMessage] = useState(
    "Welcome to Genesis. Explore the city and discover its citizens.",
  );

  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [area, setArea] = useState<WorldArea>("genesis");
  const [station, setStation] = useState<"console" | "vault" | "pads" | "synth" | "dj" | "check-in" | "passport" | "guide" | "settings" | "relay-signal" | "relay-console" | null>(null);
  const [studioVisited, setStudioVisited] = useState(false);
  const [selectedRelaySignal,setSelectedRelaySignal]=useState<RelaySignalId|null>(null);
  const inCrib = area === "crib";
  const inClub = area === "club";
  const inRelay = area === "relay";
  const relayOpen = relayUnlocked(player?.completedMissions??[]);
  const clubUnlocked = canEnterUnderground(player?.completedMissions ?? []);

  const interactionLock = useRef(false);
  const sessionActive = useRef(true);
  useEffect(() => {
    sessionActive.current = true;
    soundEngine.setMuted(false);
    sampleEngine.setMuted(false);
    return () => {
      sessionActive.current = false;
      haltSession();
    };
  }, []);

  function haltSession() {
    abortRating();
    resetRating();
    clubTransport.stop();
    studioTransport.stop();
    sampleEngine.stopAll();
    soundEngine.stopAll();
    resetTouchMovement();
  }

  function saveAndExit() {
    if (!window.confirm("Save progress and return to the menu? Your saved compositions, SoundVault and missions stay. Unsaved studio edits and active sets are not saved.")) return;
    if (!leaveWorld()) {
      setMessage("Unable to save your session. You can keep playing and try again.");
      return;
    }
    sessionActive.current = false;
    haltSession();
  }
  const studioComplete = player?.completedMissions.includes(STUDIO_MISSION_ID) ?? false;
  const previousStudioComplete = useRef(studioComplete);
  useEffect(() => {
    if (studioComplete && !previousStudioComplete.current) {
      setMessage(`MISSION COMPLETE — Make Your Frequency. +${STUDIO_REWARD_XP} XP / +${STUDIO_REWARD_CR} CR`);
      void soundEngine.playReward().catch(console.error);
    }
    previousStudioComplete.current = studioComplete;
  }, [studioComplete]);

  const nightComplete = player?.completedMissions.includes(NIGHT_MISSION_ID) ?? false;
  const previousNightComplete = useRef(nightComplete);
  useEffect(() => {
    if (nightComplete && !previousNightComplete.current) {
      setMessage(`MISSION COMPLETE — Own the Night. +${NIGHT_REWARD_XP} XP / +${NIGHT_REWARD_CR} CR. Headliner status earned!`);
      void soundEngine.playReward().catch(console.error);
    }
    previousNightComplete.current = nightComplete;
  }, [nightComplete]);

  const relayComplete = player?.completedMissions.includes(RELAY_MISSION_ID) ?? false;
  const previousRelayComplete=useRef(relayComplete);
  useEffect(()=>{
    if(relayComplete&&!previousRelayComplete.current){
      setMessage(`MISSION COMPLETE — Beyond the Static. +${RELAY_REWARD_XP} XP / +${RELAY_REWARD_CR} CR. The Relay is online!`);
      void soundEngine.playReward().catch(console.error);
    }
    previousRelayComplete.current=relayComplete;
  },[relayComplete]);

  const firstComplete =
    player?.completedMissions.includes("first-frequency") ?? false;

  const voicesComplete =
    player?.completedMissions.includes("voices-of-genesis") ?? false;

  const allCitizensMet = CITIZENS.every((person) =>
    player?.metCitizens.includes(person.id),
  );

  useEffect(() => {
    if (firstComplete && allCitizensMet && !voicesComplete) {
      completeMission("voices-of-genesis", 100, 75);

      setMessage("MISSION COMPLETE — Voices of Genesis. +100 XP / +75 CR");

      void soundEngine.playReward().catch(console.error);
    }
  }, [firstComplete, allCitizensMet, voicesComplete, completeMission]);

  useEffect(() => {
    if (!inCrib) return;
    const handleVaultKey = (event: KeyboardEvent) => {
      if (!canUseWorldKeyboard(event.target) || event.key.toLowerCase() !== "v" || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
      if (worldControlsBlocked("crib")) return;
      if (!voicesComplete) { setMessage("Complete Voices of Genesis to unlock SoundVault."); return; }
      worldInput.dialogueOpen = true;
      resetTouchMovement();
      setStation("vault");
    };
    window.addEventListener("keydown", handleVaultKey);
    return () => window.removeEventListener("keydown", handleVaultKey);
  }, [inCrib, voicesComplete]);

  if (!player) return null;
  const playerId = player.id;
  const journey=deriveJourney(player,{ownerId:vaultOwner,captured});
  const waypoint=showWaypoint?routeForArea(journey.objective,area).waypoint:null;

  function changeArea(next: WorldArea) {
    abortRating();
    clubTransport.stop();
    studioTransport.stop();
    sampleEngine.stopAll();
    resetTouchMovement();
    worldInput.dialogueOpen = false;
    worldInput.area = next;
    worldInput.transitioning = true;
    setNearby(null);
    setStation(null);
    setSelectedRelaySignal(null);
    setArea(next);
    focusGameView();
  }

  function closeStation() {
    abortRating();
    clubTransport.stop();
    studioTransport.stop();
    sampleEngine.stopAll();
    resetTouchMovement();
    setStation(null);
    setSelectedRelaySignal(null);
    worldInput.dialogueOpen = false;
    focusGameView();
  }

  function openPassport() {
    if (!sessionActive.current || !usePlayerStore.getState().inWorld || busy || citizen || station || worldInput.dialogueOpen || worldInput.transitioning || interactionLock.current) return;
    worldInput.dialogueOpen = true;
    resetTouchMovement();
    setStation("passport");
  }

  function openGuide() {
    if (!sessionActive.current || !usePlayerStore.getState().inWorld || busy || citizen || station || worldInput.dialogueOpen || worldInput.transitioning || interactionLock.current) return;
    worldInput.dialogueOpen = true;
    resetTouchMovement();
    setStation("guide");
  }

  function openSettings() {
    if (!sessionActive.current || !usePlayerStore.getState().inWorld || busy || citizen || station || worldInput.dialogueOpen || worldInput.transitioning || interactionLock.current) return;
    worldInput.dialogueOpen = true;
    resetTouchMovement();
    setStation("settings");
  }

  async function handleInteraction(location: WorldLocation) {
    if (!sessionActive.current || !usePlayerStore.getState().inWorld || interactionLock.current || worldInput.dialogueOpen || worldInput.transitioning) {
      return;
    }

    if (worldInput.area === "relay") {
      if (location.id === RELAY_EXIT.id) {
        changeArea("genesis");
        setMessage("Back in Genesis. Your aligned field signals remain saved.");
        return;
      }
      if (!relayOpen) { setMessage("Complete Own the Night to unlock The Relay."); return; }
      const signal=relaySignalAt(location.id);
      if(signal){
        worldInput.dialogueOpen=true;
        resetTouchMovement();
        setSelectedRelaySignal(signal.id);
        setStation("relay-signal");
      }else if(location.id===RELAY_CONSOLE.id){
        worldInput.dialogueOpen=true;
        resetTouchMovement();
        setStation("relay-console");
      }
      return;
    }

    if (worldInput.area === "club") {
      if (location.id === "club-exit") {
        changeArea("genesis");
        setMessage("Back in Genesis. Your compositions remain saved.");
      } else if (location.id === "club-dj") {
        if (!clubUnlocked) { setMessage("Complete Make Your Frequency to unlock the DJ booth."); return; }
        worldInput.dialogueOpen = true;
        resetTouchMovement();
        setStation("dj");
      } else if (location.id === "club-check-in") {
        if (!clubUnlocked) { setMessage("Complete Make Your Frequency to unlock venue check-in."); return; }
        worldInput.dialogueOpen = true;
        resetTouchMovement();
        setStation("check-in");
      } else {
        setMessage(location.description);
      }
      return;
    }

    if (worldInput.area === "crib") {
      if (location.id === "crib-exit") {
        changeArea("genesis");
        setMessage("Back in Genesis. Your studio draft is retained for this session.");
      } else if (location.id === "crib-console") {
        worldInput.dialogueOpen = true;
        resetTouchMovement();
        usePlayerStore.getState().recordStudioMilestone(playerId, "consoleOpened");
        setStudioVisited(true);
        setStation("console");
      } else if (location.id === "crib-vault") {
        if (!voicesComplete) { setMessage("Complete Voices of Genesis to unlock SoundVault."); return; }
        worldInput.dialogueOpen = true;
        resetTouchMovement();
        setStation("vault");
      } else if (location.id === "crib-pads" || location.id === "crib-synth") {
        worldInput.dialogueOpen = true;
        resetTouchMovement();
        setStation(location.id === "crib-pads" ? "pads" : "synth");
      } else {
        setMessage(location.description);
      }
      return;
    }

    if (location.id === RELAY_ENTRANCE.id) {
      if (!relayOpen) {
        setMessage("The Relay is locked. Complete Mission 005 — Own the Night.");
        return;
      }
      try {
        if (!usePlayerStore.getState().recordRelayEntry(playerId)) {
          setMessage("The transit gate is unavailable. Please try again.");
          return;
        }
      } catch(error) {
        console.error(error);
        setMessage("Unable to save the district visit. Please try again.");
        return;
      }
      changeArea("relay");
      setMessage(relayComplete?"Welcome back to The Relay. Preview your restored transmission.":"Welcome to District 01. Align Rail Knock, Carrier Tone and Skyline Echo, then return to the console.");
      return;
    }

    if (location.id === CLUB_ENTRANCE.id) {
      if (!clubUnlocked) {
        setMessage("The Underground is locked. Complete Mission 004 — Make Your Frequency.");
        return;
      }
      if (!nightComplete) {
        try {
          if (!usePlayerStore.getState().recordNightMilestone(playerId, "entered")) {
            setMessage("Venue check-in is unavailable for this guest. Please try again.");
            return;
          }
        } catch (error) {
          console.error(error);
          setMessage("Mission progress could not be saved. Please try entering again.");
          return;
        }
      }
      changeArea("club");
      setMessage(nightComplete ? "Welcome back, Headliner. The DJ booth is ready." : "Welcome to The Underground. Visit the amber check-in marker for Mission 005.");
      return;
    }

    if (location.id === "your-crib") {
      discoverLocation(location.id);
      usePlayerStore.getState().recordStudioMilestone(playerId, "entered");
      changeArea("crib");
      setMessage("Welcome to The Crib. Approach a station and interact.");
      return;
    }

    interactionLock.current = true;
    setBusy(true);

    try {
      discoverLocation(location.id);

      if (location.id === "frequency-core") {
        await soundEngine.playFrequency();
        if (!sessionActive.current || !usePlayerStore.getState().inWorld || usePlayerStore.getState().player?.id !== playerId) return;

        publishSoundPulse(location.x, location.y, location.color);

        const currentPlayer = usePlayerStore.getState().player;

        if (!currentPlayer?.completedMissions.includes("first-frequency")) {
          completeMission("first-frequency", 50, 25);

          setMessage(
            "MISSION COMPLETE — The First Frequency. Meet the citizens of Genesis next.",
          );
        } else {
          setMessage(
            "The Frequency Core is active. The city responds to your sound.",
          );
        }
      } else {
        await soundEngine.playDiscovery();
        if (!sessionActive.current || !usePlayerStore.getState().inWorld || usePlayerStore.getState().player?.id !== playerId) return;

        publishSoundPulse(location.x, location.y, location.color);

        const person = getCitizen(location.id);

        if (person) {
          worldInput.dialogueOpen = true;
          setCitizen(person);

          setMessage(`Incoming transmission from ${person.name}.`);
        } else {
          setMessage(
            `${location.name} discovered.`,
          );
        }
      }
    } catch (error) {
      console.error(error);

      setMessage("Audio could not start. Please try interacting again.");
    } finally {
      interactionLock.current = false;
      setBusy(false);
    }
  }

  function finishConversation() {
    if (!citizen) return;

    meetCitizen(citizen.id);

    setMessage(`Knowledge unlocked — ${citizen.knowledge}`);

    setCitizen(null);
    worldInput.dialogueOpen = false;
    focusGameView();
  }

  function toggleMute() {
    const next = !muted;

    soundEngine.setMuted(next);
    sampleEngine.setMuted(next);
    setMuted(next);
  }

  return (
    <main className="world-page premium-world">
      <header className="world-header">
        <div className="brand">
          <AudioLines size={26} />
          OFFBEAT<span>.</span>
        </div>

        <div className="world-district">
          <MapPin size={14} />
          {inCrib ? "THE CRIB / PRIVATE STUDIO" : inClub ? "THE UNDERGROUND / NIGHTCLUB" : inRelay ? "THE RELAY / DISTRICT 01" : "GENESIS / DISTRICT 00"}
        </div>

        <div className="player-stats">
          <span>LVL {player.level}</span>
          <span>{player.xp} XP</span>
          <span>{player.credits} CR</span>
        </div>

        <div className="world-actions">
          <button
            className="exit-button"
            onClick={toggleMute}
            aria-label="Mute sound"
            aria-pressed={muted}
            title={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <button className="exit-button" onClick={openGuide} disabled={busy || !!citizen || !!station} aria-label="Open Journey Guide">
            JOURNEY
          </button>

          <button className="exit-button" onClick={openPassport} disabled={busy || !!citizen || !!station} aria-label="Open Sonic Passport">
            PASSPORT
          </button>

          <button className="exit-button" type="button" onClick={openSettings} disabled={busy||!!citizen||!!station} aria-label="Open settings"><Settings size={17} aria-hidden="true"/> SETTINGS</button>

          <button className="exit-button premium-exit" onClick={saveAndExit}>
            <LogOut size={16} />
            SAVE & EXIT
          </button>
        </div>
      </header>

      <div className="game-layout">
        <section className="game-panel">
          <GameCanvas
            alias={player.alias}
            area={area}
            stationOpen={station !== null || citizen !== null}
            onLocationChange={setNearby}
            onInteract={handleInteraction}
          />

          <div className="game-location-tag">
            <span className="live-dot" />
            {inCrib ? "THE CRIB IS ONLINE" : inClub ? "THE UNDERGROUND IS ONLINE" : inRelay ? (relayComplete ? "THE RELAY IS ONLINE" : "DISTRICT 01 / SIGNAL LOST") : "GENESIS IS ONLINE"}
          </div>

          {!citizen && !station && <TouchControls />}

          {nearby && !citizen && !station && (
            <div className="interaction-prompt">
              <span className="interaction-label">SIGNAL DETECTED</span>

              <strong>{nearby.name}</strong>

              <p>{nearby.id === RELAY_ENTRANCE.id && relayOpen ? "Transit unlocked. Travel to District 01." : nearby.id === CLUB_ENTRANCE.id && clubUnlocked ? "Venue unlocked. Enter with your saved compositions." : nearby.description}</p>

              <button disabled={busy} onClick={() => {void handleInteraction(nearby);focusGameView();}}>
                <kbd>E</kbd>

                {nearby.id === "your-crib" ? "ENTER THE CRIB" : (nearby.id === "crib-exit" || nearby.id === "club-exit" || nearby.id === RELAY_EXIT.id) ? "RETURN TO GENESIS" : nearby.id === RELAY_ENTRANCE.id ? (relayOpen ? "ENTER THE RELAY" : "CHECK ACCESS") : nearby.id === RELAY_CONSOLE.id ? "OPEN TRANSMISSION CONSOLE" : relaySignalAt(nearby.id) ? "TUNE SIGNAL" : nearby.id === CLUB_ENTRANCE.id ? (clubUnlocked ? "ENTER THE UNDERGROUND" : "CHECK ACCESS") : nearby.id === "club-dj" ? "OPEN DJ BOOTH" : nearby.id === "club-check-in" ? "OPEN CHECK-IN" : getCitizen(nearby.id) ? "START CONVERSATION" : "INTERACT"}
              </button>
            </div>
          )}

          {citizen && (
            <CitizenDialogue
              key={citizen.id}
              citizen={citizen}
              onComplete={finishConversation}
              onClose={() => {
                setCitizen(null);
                worldInput.dialogueOpen = false;
                focusGameView();
              }}
            />
          )}
        </section>

        <aside className="game-sidebar" aria-label="Game dashboard">
          <JourneyHud progress={journey} area={area} showWaypoint={showWaypoint} onToggle={()=>setShowWaypoint(v=>!v)} onOpen={openGuide} disabled={busy||!!citizen||!!station}/>
          <section className="hud-card premium-transmission">
            <div className="hud-label">
              <Zap size={14} />
              CITY TRANSMISSION
            </div>

            <p className="transmission-text" aria-live="polite">
              {message}
            </p>
          </section>

          {inCrib ? <CribMinimap waypoint={waypoint}/> : inClub ? <ClubMinimap waypoint={waypoint}/> : inRelay ? <RelayMinimap waypoint={waypoint}/> : <Minimap waypoint={waypoint}/>}
          <SoundHunting muted={muted} dialogueActive={citizen !== null || station !== null} inCrib={area !== "genesis"} />
          {inCrib && <section className="hud-card">
            <div className="hud-label">THE CRIB / STATIONS</div>
            <p>Frequency Console — ready</p>
            <p>SoundVault — {voicesComplete ? "ready" : "locked"}</p>
            <p>Live Pads — ready</p>
            <p>Synth Keyboard — ready</p>
            <p>Walk to the exit marker to return to Genesis.</p>
          </section>}

          {inClub && <ClubCrowdPanel compact />}
          {inClub && <ClubRatingPanel compact />}

          <details className="premium-hud-group">
            <summary><span>Mission dossier</span><span className="premium-summary-icon" aria-hidden="true"/></summary>
            <div className="premium-hud-group-body">
              {(area==="genesis"||inRelay||relayOpen)&&<RelayMissionCard />}
              <NightMissionCard />
              <StudioMissionCard />

              <section className="hud-card">
                <div className="hud-label">THE UNDERGROUND / VENUE</div>
                <h2>{clubUnlocked ? (inClub ? "Live DJ deck" : "Venue unlocked") : "Venue locked"}</h2>
                <p>{clubUnlocked ? (inClub ? "Check in for Own the Night, or practice and perform at the DJ booth. The south exit returns to Genesis." : "Find the pink CLUB ENTRANCE marker east of the Underground citizen, near the northeast building.") : "Complete Make Your Frequency to unlock the club."}</p>
              </section>

              {!firstComplete ? (
                <section className="hud-card">
                  <div className="hud-label">
                    <RadioTower size={14} />
                    MAIN STORY / 001
                  </div>

                  <h2>The First Frequency</h2>

                  <p>Restore the ancient transmitter in the central plaza.</p>

                  <div className="mission-state">
                    <Navigation size={17} />
                    FIND THE FREQUENCY CORE
                  </div>

                  <div className="mission-rewards">
                    <span>+50 XP</span>
                    <span>+25 CR</span>
                  </div>
                </section>
              ) : (
                <section className="hud-card">
                  <div className="hud-label">
                    <Users size={14} />
                    MAIN STORY / 002
                  </div>

                  <h2>Voices of Genesis</h2>

                  <p>
                    Meet the citizens who understand the city's forgotten sound.
                  </p>

                  <div className="citizen-checklist">
                    {CITIZENS.map((person) => {
                      const met = player.metCitizens.includes(person.id);

                      return (
                        <div
                          key={person.id}
                          className={met ? "citizen-check met" : "citizen-check"}
                        >
                          <span
                            className="citizen-dot"
                            style={{
                              background: person.color,
                            }}
                          />

                          <span>Meet {person.name}</span>

                          {met && <CheckCircle2 size={15} />}
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className={
                      voicesComplete ? "mission-state completed" : "mission-state"
                    }
                  >
                    {voicesComplete
                      ? "MISSION COMPLETED"
                      : `${journey.citizensMet} / ${journey.citizenTotal} CITIZENS MET`}
                  </div>

                  <div className="mission-rewards">
                    <span>+100 XP</span>
                    <span>+75 CR</span>
                  </div>
                </section>
              )}

            </div>
          </details>
          <details className="premium-hud-group">
            <summary><span>Artist identity &amp; exploration</span><span className="premium-summary-icon" aria-hidden="true"/></summary>
            <div className="premium-hud-group-body">
              <section className="hud-card">
                <div className="hud-label">PLAYER IDENTITY</div>

                <h2>{player.alias}</h2>
                {nightComplete && <span className="night-player-title">UNDERGROUND HEADLINER</span>}

                <div className="xp-label">
                  <span>LEVEL {player.level}</span>
                  <span>{player.xp % 100} / 100 XP</span>
                </div>

                <div className="xp-track">
                  <div
                    className="xp-fill"
                    style={{
                      width: `${player.xp % 100}%`,
                    }}
                  />
                </div>
              </section>

              <SonicDNACard />

              <section className="hud-card">
                <div className="hud-label">
                  <Compass size={14} />
                  EXPLORATION
                </div>

                <div className="discovery-count">
                  {journey.locations}
                  <span> / {journey.locationTotal}</span>
                </div>

                <p>Genesis locations discovered</p>
              </section>

            </div>
          </details>
          <section className="hud-card controls-card">
            <div className="hud-label">
              <Keyboard size={14} />
              CONTROLS
            </div>

            <p id="offbeat-game-controls">Focus the game view (click or Tab), then WASD / arrow keys — Move</p>
            <p>E — Interact</p>
            {(area==="genesis"||inCrib) && <p>V — Open SoundVault</p>}
            <p>Touch controls — Mobile</p>
          </section>
        </aside>
      </div>

      {studioVisited && <StudioOverlay open={station === "console"} onClose={closeStation} muted={muted} onToggleMute={toggleMute} />}
      {station === "vault" && <SoundVault onClose={closeStation} />}
      {(station === "pads" || station === "synth") && <PerformanceStation key={station} mode={station} onClose={closeStation} muted={muted} onToggleMute={toggleMute} />}

      {station === "dj" && <ClubSoundcheck key={playerId} ownerId={playerId} onClose={closeStation} muted={muted} onToggleMute={toggleMute} />}

      {station === "check-in" && <ClubCheckIn key={playerId} ownerId={playerId} onClose={closeStation} />}

      {station === "settings" && <SettingsDialog onClose={closeStation} />}

      {station === "guide" && <JourneyGuide key={playerId} ownerId={playerId} onClose={closeStation} />}

      {station === "passport" && <SonicPassport key={playerId} ownerId={playerId} onClose={closeStation} />}

      {station==="relay-signal"&&selectedRelaySignal&&relaySignal(selectedRelaySignal)&&<RelaySignalDialog key={selectedRelaySignal} ownerId={playerId} signal={relaySignal(selectedRelaySignal)!} muted={muted} onClose={closeStation}/>}
      {station==="relay-console"&&<RelayConsole key={playerId} ownerId={playerId} muted={muted} onClose={closeStation}/>}

      <footer className="game-footer">
        <span>OFFBEAT / {inRelay?"THE RELAY":inClub?"THE UNDERGROUND":inCrib?"THE CRIB":"GENESIS DISTRICT"}</span>
        <span>BETA BUILD 1.0.0-beta.1</span>
      </footer>
    </main>
  );
}
