
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  AudioLines,
  CheckCircle2,
} from 'lucide-react'

import FrequencyHunter from './FrequencyHunter'
import SoundVault from './SoundVault'

import {
  SOUND_FRAGMENTS,
} from '../game/entities/sounds'

import type {
  SoundFragment,
} from '../game/entities/sounds'

import {
  worldEvents,
  worldInput,
  publishSoundPulse,
  canUseWorldKeyboard,
  focusGameView,
  lastPublishedPosition,
  worldControlsBlocked,
} from '../game/systems/worldEvents'

import type {
  PlayerPosition,
} from '../game/systems/worldEvents'

import {
  usePlayerStore,
} from '../stores/playerStore'

import {
  useSoundStore,
} from '../stores/soundStore'

import {
  sampleEngine,
} from '../audio/sampleEngine'

import '../styles/sound-hunting.css'

interface SoundHuntingProps {
  muted: boolean
  dialogueActive: boolean
  inCrib?: boolean
}

export default function SoundHunting({
  muted,
  dialogueActive,
  inCrib = false,
}: SoundHuntingProps) {
  const player = usePlayerStore(
    (state) => state.player,
  )

  const completeMission = usePlayerStore(
    (state) => state.completeMission,
  )

  const captured = useSoundStore(
    (state) => state.captured,
  )

  const ownerId = useSoundStore(
    (state) => state.ownerId,
  )

  const bindPlayer = useSoundStore(
    (state) => state.bindPlayer,
  )

  const captureSound = useSoundStore(
    (state) => state.captureSound,
  )

  const [position, setPosition] =
    useState<PlayerPosition>({
      x: 1000,
      y: 920,
    })

  const [positionReady, setPositionReady] =
    useState(false)

  const [vaultOpen, setVaultOpen] =
    useState(false)

  const [busy, setBusy] = useState(false)

  const [message, setMessage] = useState(
    'The city is full of unheard frequencies.',
  )

  const captureLock = useRef(false)

  const playerId = player?.id

  const unlocked =
    player?.completedMissions.includes(
      'voices-of-genesis',
    ) ?? false

  const missionComplete =
    player?.completedMissions.includes(
      'hunt-the-unheard',
    ) ?? false

  useEffect(() => {
    if (playerId) {
      bindPlayer(playerId)
    }
  }, [playerId, bindPlayer])

  useEffect(() => {
    sampleEngine.setMuted(muted)
  }, [muted])

  useEffect(() => {
    const handlePosition = (event: Event) => {
      setPosition(
        (event as CustomEvent<PlayerPosition>)
          .detail,
      )

      setPositionReady(true)
    }

    worldEvents.addEventListener(
      'player-position',
      handlePosition,
    )

    return () => {
      worldEvents.removeEventListener(
        'player-position',
        handlePosition,
      )

      sampleEngine.stopAll()
    }
  }, [])

  useEffect(() => {
    if (
      unlocked &&
      playerId &&
      ownerId === playerId &&
      SOUND_FRAGMENTS.every((sound) =>
        captured.some(
          (item) => item.soundId === sound.id,
        ),
      ) &&
      !missionComplete
    ) {
      completeMission(
        'hunt-the-unheard',
        150,
        100,
      )

      setMessage(
        'MISSION COMPLETE — +150 XP / +100 CR',
      )
    }
  }, [
    unlocked,
    captured,
    playerId,
    ownerId,
    missionComplete,
    completeMission,
  ])

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (
        !canUseWorldKeyboard(event.target) ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      ) {
        return
      }

      const target = event.target

      if (
        target instanceof HTMLElement &&
        target.closest(
          'input, textarea, select, [contenteditable]',
        )
      ) {
        return
      }

      if (
        event.key.toLowerCase() === 'v' &&
        !inCrib &&
        !worldControlsBlocked('genesis') &&
        !worldInput.transitioning &&
        unlocked &&
        !dialogueActive &&
        !worldInput.dialogueOpen
      ) {
        worldInput.dialogueOpen = true
        setVaultOpen(true)
      }
    }

    window.addEventListener(
      'keydown',
      handleKey,
    )

    return () => {
      window.removeEventListener(
        'keydown',
        handleKey,
      )
    }
  }, [unlocked, dialogueActive, inCrib])

  async function handleCapture(
    sound: SoundFragment,
  ) {
    if (
      captureLock.current ||
      inCrib ||
      worldControlsBlocked('genesis') ||
      worldInput.area !== 'genesis' ||
      worldInput.transitioning ||
      !unlocked ||
      !positionReady ||
      ownerId !== playerId ||
      dialogueActive ||
      worldInput.dialogueOpen
    ) {
      return
    }

    const currentPosition = lastPublishedPosition('genesis')
    if(!currentPosition)return
    const distance = Math.hypot(
      sound.x - currentPosition.x,
      sound.y - currentPosition.y,
    )

    if (distance > 90) return

    captureLock.current = true
    setBusy(true)

    try {
      const success = captureSound(sound.id)

      if (!success) return

      publishSoundPulse(
        sound.x,
        sound.y,
        Number.parseInt(
          sound.color.slice(1),
          16,
        ),
      )

      setMessage(
        `CAPTURED — ${sound.name} added to SoundVault.`,
      )

      try {
        await sampleEngine.play(sound)
      } catch {
        setMessage(
          `${sound.name} captured. Audio preview unavailable.`,
        )
      }
    } finally {
      captureLock.current = false
      setBusy(false)
      focusGameView()
    }
  }

  if (inCrib) return null

  return (
    <div className="sound-hunting">
      <FrequencyHunter
        unlocked={unlocked}
        position={position}
        busy={
          busy ||
          !positionReady ||
          dialogueActive ||
          vaultOpen ||
          ownerId !== playerId
        }
        onCapture={(sound) =>
          void handleCapture(sound)
        }
      />

      {unlocked && (
        <>
          <section className="hud-card">
            <div className="hud-label">
              <AudioLines size={14} />
              MAIN STORY / 003
            </div>

            <h2>Hunt the Unheard</h2>

            <p>
              Capture the six hidden sounds
              of Genesis.
            </p>

            <div className="hunt-progress">
              <div
                style={{
                  width: `${
                    captured.length /
                    SOUND_FRAGMENTS.length *
                    100
                  }%`,
                }}
              />
            </div>

            <div className="hunter-meta">
              <span>
                {captured.length} / 6 SOUNDS
              </span>

              <span>
                {missionComplete
                  ? 'COMPLETE'
                  : 'IN PROGRESS'}
              </span>
            </div>

            {missionComplete && (
              <div className="mission-state completed">
                <CheckCircle2 size={16} />
                MISSION COMPLETED
              </div>
            )}

            <div className="mission-rewards">
              <span>+150 XP</span>
              <span>+100 CR</span>
            </div>

            <button
              className="hunter-button"
              disabled={
                dialogueActive ||
                vaultOpen ||
                ownerId !== playerId
              }
              onClick={() => {
                if (worldInput.dialogueOpen) {
                  return
                }

                worldInput.dialogueOpen = true
                setVaultOpen(true)
              }}
            >
              <AudioLines size={17} />
              OPEN SOUNDVAULT [V]
            </button>

            <p
              className="hunt-message"
              aria-live="polite"
            >
              {message}
            </p>
          </section>

          {vaultOpen && (
            <SoundVault
              onClose={() => {
                setVaultOpen(false)
                worldInput.dialogueOpen = false
                focusGameView()
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
