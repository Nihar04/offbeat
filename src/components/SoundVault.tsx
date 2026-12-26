import { useEffect, useRef, useState } from "react";

import { AudioLines, Play, X, Lock, RotateCcw, Save } from "lucide-react";

import {
  SOUND_FRAGMENTS,
  RARITY_COLORS,
  getSoundFragment,
} from "../game/entities/sounds";

import { sampleEngine, DEFAULT_SAMPLE_OPTIONS } from "../audio/sampleEngine";

import { useSoundStore } from "../stores/soundStore";

import { worldInput, resetTouchMovement } from "../game/systems/worldEvents";

interface VaultProps {
  onClose: () => void;
}

export default function SoundVault({ onClose }: VaultProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const captured = useSoundStore((state) => state.captured);

  const updateSound = useSoundStore((state) => state.updateSound);

  const [selectedId, setSelectedId] = useState<string | null>(
    captured[0]?.soundId ?? null,
  );

  const [options, setOptions] = useState(
    captured[0]?.options ?? DEFAULT_SAMPLE_OPTIONS,
  );

  const [status, setStatus] = useState("");

  const selected = selectedId ? getSoundFragment(selectedId) : undefined;

  useEffect(() => {
    worldInput.dialogueOpen = true;
    resetTouchMovement();
    const node=dialog.current;
    if(node&&!node.open)node.showModal();

    return () => {
      if(node?.open)node.close();
      worldInput.dialogueOpen = false;
      sampleEngine.stopAll();
    };
  }, []);

  async function preview() {
    if (!selected) return;

    try {
      sampleEngine.stopAll();

      await sampleEngine.play(selected, options);

      setStatus("Previewing sound");
    } catch {
      setStatus("Audio unavailable. Try again.");
    }
  }

  return (
    <dialog ref={dialog}
        className="sound-vault native-vault-dialog"
        onCancel={event=>{event.preventDefault();onClose();}}
        aria-label="SoundVault inventory"
      >
        <header className="vault-header">
          <div>
            <small>OFFBEAT / PERSONAL INVENTORY</small>

            <h2>
              <AudioLines size={26} />
              SOUNDVAULT<span>.</span>
            </h2>
          </div>

          <button
            autoFocus
            className="exit-button"
            onClick={onClose}
            aria-label="Close SoundVault"
          >
            <X size={22} />
          </button>
        </header>

        <div className="vault-progress">
          <span>GENESIS / SERIES 001</span>

          <strong>
            {captured.length} / {SOUND_FRAGMENTS.length} COLLECTED
          </strong>
        </div>

        <div className="vault-layout">
          <div className="vault-grid">
            {SOUND_FRAGMENTS.map((sound, index) => {
              const owned = captured.find((item) => item.soundId === sound.id);

              const color = RARITY_COLORS[sound.rarity];

              return (
                <button
                  key={sound.id}
                  disabled={!owned}
                  className={
                    "sound-card" +
                    (selectedId === sound.id ? " selected" : "") +
                    (!owned ? " locked" : "")
                  }
                  style={{
                    borderColor: owned ? color : "#30303d",
                  }}
                  onClick={() => {
                    if (!owned) return;

                    sampleEngine.stopAll();

                    setSelectedId(sound.id);
                    setOptions({
                      ...owned.options,
                    });

                    setStatus("");
                  }}
                >
                  <div className="sound-card-top">
                    <span
                      style={{
                        color: owned ? color : "#777783",
                      }}
                    >
                      {owned ? sound.rarity.toUpperCase() : "UNKNOWN"}
                    </span>

                    <span>{String(index + 1).padStart(3, "0")}</span>
                  </div>

                  <div className="sound-card-art">
                    {owned ? (
                      <svg viewBox="0 0 120 50" aria-hidden="true">
                        {Array.from({ length: 30 }, (_, i) => {
                          const height =
                            3 +
                            Math.abs(
                              Math.sin(i * (index + 1) * 0.7) *
                                Math.cos(i * 0.13),
                            ) *
                              20;

                          return (
                            <line
                              key={i}
                              x1={i * 4 + 2}
                              x2={i * 4 + 2}
                              y1={25 - height}
                              y2={25 + height}
                              stroke={color}
                              strokeWidth="2"
                            />
                          );
                        })}
                      </svg>
                    ) : (
                      <Lock size={26} />
                    )}
                  </div>

                  <strong>{owned ? sound.name : "Undiscovered"}</strong>

                  <small>
                    {owned ? sound.category.toUpperCase() : "SIGNAL LOCKED"}
                  </small>
                </button>
              );
            })}
          </div>

          <div className="mutation-panel">
            {selected ? (
              <>
                <small>NOISE ALCHEMY / LAB</small>

                <h3>{selected.name}</h3>

                <p>{selected.description}</p>

                <button
                  className="hunter-button"
                  onClick={() => void preview()}
                >
                  <Play size={16} />
                  PREVIEW SOUND
                </button>

                <label className="mutation-control">
                  <span>
                    Pitch
                    <strong>{options.pitch} st</strong>
                  </span>

                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="1"
                    value={options.pitch}
                    onChange={(event) =>
                      setOptions({
                        ...options,
                        pitch: Number(event.target.value),
                      })
                    }
                  />
                </label>

                <label className="mutation-control">
                  <span>
                    Filter cutoff
                    <strong>{options.cutoff} Hz</strong>
                  </span>

                  <input
                    type="range"
                    min="200"
                    max="18000"
                    step="100"
                    value={options.cutoff}
                    onChange={(event) =>
                      setOptions({
                        ...options,
                        cutoff: Number(event.target.value),
                      })
                    }
                  />
                </label>

                <label className="mutation-control">
                  <span>
                    Duration
                    <strong>{options.duration.toFixed(1)}x</strong>
                  </span>

                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={options.duration}
                    onChange={(event) =>
                      setOptions({
                        ...options,
                        duration: Number(event.target.value),
                      })
                    }
                  />
                </label>

                <div className="mutation-actions">
                  <button
                    className="exit-button"
                    onClick={() => {
                      setOptions({
                        ...DEFAULT_SAMPLE_OPTIONS,
                      });

                      setStatus("Parameters reset. Save to keep.");
                    }}
                  >
                    <RotateCcw size={14} />
                    RESET
                  </button>

                  <button
                    className="hunter-button"
                    onClick={() => {
                      updateSound(selected.id, options);

                      setStatus("Mutation saved successfully");
                    }}
                  >
                    <Save size={14} />
                    SAVE
                  </button>
                </div>

                <p className="mutation-status" aria-live="polite">
                  {status}
                </p>

                <div className="sound-knowledge">
                  <small>BEHIND THE FREQUENCY</small>

                  <p>{selected.knowledge}</p>
                </div>
              </>
            ) : (
              <div className="vault-empty">
                <AudioLines size={40} />

                <h3>Silence is a beginning.</h3>

                <p>Capture your first sound to begin experimenting.</p>
              </div>
            )}
          </div>
        </div>

        <footer className="vault-footer">YOUR SOUNDS. YOUR RULES.</footer>
    </dialog>
  );
}
