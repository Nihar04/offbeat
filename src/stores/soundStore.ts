
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import {
  getSoundFragment,
} from '../game/entities/sounds'

import {
  DEFAULT_SAMPLE_OPTIONS,
} from '../audio/sampleEngine'

import type {
  SampleOptions,
} from '../audio/sampleEngine'

interface CapturedSound {
  soundId: string
  capturedAt: string
  options: SampleOptions
}

interface SoundState {
  ownerId: string | null
  captured: CapturedSound[]

  bindPlayer: (playerId: string) => void

  captureSound: (
    soundId: string,
  ) => boolean

  updateSound: (
    soundId: string,
    options: SampleOptions,
  ) => void

  resetVault: () => void
}

export const useSoundStore = create<SoundState>()(
  persist(
    (set, get) => ({
      ownerId: null,
      captured: [],

      bindPlayer: (playerId) => {
        if (get().ownerId === playerId) {
          return
        }

        set({
          ownerId: playerId,
          captured: [],
        })
      },

      captureSound: (soundId) => {
        const state = get()

        if (!state.ownerId) return false

        if (!getSoundFragment(soundId)) {
          return false
        }

        if (
          state.captured.some(
            (item) => item.soundId === soundId,
          )
        ) {
          return false
        }

        set({
          captured: [
            ...state.captured,
            {
              soundId,
              capturedAt:
                new Date().toISOString(),
              options: {
                ...DEFAULT_SAMPLE_OPTIONS,
              },
            },
          ],
        })

        return true
      },

      updateSound: (soundId, options) => {
        set((state) => ({
          captured: state.captured.map(
            (item) =>
              item.soundId === soundId
                ? {
                    ...item,
                    options: { ...options },
                  }
                : item,
          ),
        }))
      },

      resetVault: () => {
        set({
          ownerId: null,
          captured: [],
        })
      },
    }),

    {
      name: 'offbeat-soundvault-v1',
      version: 1,
    },
  ),
)
