
import { Radar, Radio, Lock } from 'lucide-react'

import {
  SOUND_FRAGMENTS,
} from '../game/entities/sounds'

import type {
  SoundFragment,
} from '../game/entities/sounds'

import type {
  PlayerPosition,
} from '../game/systems/worldEvents'

import {
  useSoundStore,
} from '../stores/soundStore'

interface HunterProps {
  unlocked: boolean
  position: PlayerPosition
  busy: boolean
  onCapture: (sound: SoundFragment) => void
}

export default function FrequencyHunter({
  unlocked,
  position,
  busy,
  onCapture,
}: HunterProps) {
  const captured = useSoundStore(
    (state) => state.captured,
  )

  const signals = SOUND_FRAGMENTS
    .filter(
      (sound) =>
        !captured.some(
          (item) => item.soundId === sound.id,
        ),
    )
    .map((sound) => ({
      sound,
      distance: Math.hypot(
        sound.x - position.x,
        sound.y - position.y,
      ),
    }))
    .sort(
      (a, b) => a.distance - b.distance,
    )

  const nearest = signals[0]

  const strength = nearest
    ? Math.max(
        0,
        Math.round(
          100 - nearest.distance / 8,
        ),
      )
    : 100

  const inRange =
    nearest && nearest.distance <= 90

  const dx = nearest
    ? nearest.sound.x - position.x
    : 0

  const dy = nearest
    ? nearest.sound.y - position.y
    : 0

  const scale = Math.max(
    800,
    nearest?.distance ?? 800,
  )

  return (
    <section className="hunter-panel">
      <div className="hunter-heading">
        <Radar size={22} />

        <div>
          <strong>FREQUENCY HUNTER</strong>
          <small>MK.01 / SIGNAL SCANNER</small>
        </div>
      </div>

      {!unlocked ? (
        <div className="hunter-locked">
          <Lock size={24} />

          <strong>EQUIPMENT LOCKED</strong>

          <p>
            Complete Voices of Genesis to
            unlock your Frequency Hunter.
          </p>
        </div>
      ) : (
        <>
          <svg
            className="hunter-radar"
            viewBox="0 0 240 180"
            role="img"
            aria-label="Nearby sound signal radar"
          >
            <rect
              width="240"
              height="180"
              fill="#0a120d"
            />

            {[20, 40, 60, 80].map((r) => (
              <circle
                key={r}
                cx="120"
                cy="90"
                r={r}
                fill="none"
                stroke="#c6ff48"
                strokeOpacity="0.18"
              />
            ))}

            <path
              d="M120 10 V170 M40 90 H200"
              stroke="#c6ff48"
              strokeOpacity="0.2"
            />

            <g className="radar-sweep">
              <path
                d="M120 90 L120 10 A80 80 0 0 1 195 62 Z"
                fill="#c6ff48"
                fillOpacity="0.12"
              />
            </g>

            <circle
              cx="120"
              cy="90"
              r="4"
              fill="#c6ff48"
            />

            {nearest && (
              <circle
                cx={120 + dx / scale * 75}
                cy={90 + dy / scale * 75}
                r="5"
                fill={nearest.sound.color}
                className="radar-signal"
              />
            )}
          </svg>

          {nearest ? (
            <>
              <div className="hunter-status">
                <Radio size={14} />

                {inRange
                  ? 'CAPTURE READY'
                  : 'SIGNAL DETECTED'}
              </div>

              <div className="signal-strength">
                <div
                  style={{
                    width: `${strength}%`,
                  }}
                />
              </div>

              <div className="hunter-meta">
                <span>{strength}% SIGNAL</span>

                <span>
                  {Math.round(nearest.distance)}
                  {' '}UNITS
                </span>
              </div>

              <p className="hunter-hint">
                {nearest.sound.hint}
              </p>

              <button
                className="hunter-button"
                disabled={!inRange || busy}
                onClick={() =>
                  onCapture(nearest.sound)
                }
              >
                {busy
                  ? 'CAPTURING...'
                  : inRange
                    ? 'CAPTURE SIGNAL'
                    : 'MOVE CLOSER'}
              </button>
            </>
          ) : (
            <div className="hunter-status">
              ALL GENESIS SIGNALS CAPTURED
            </div>
          )}

          <div className="hunter-meta">
            <span>GENESIS COLLECTION</span>

            <span>
              {captured.length} /{' '}
              {SOUND_FRAGMENTS.length}
            </span>
          </div>
        </>
      )}
    </section>
  )
}
