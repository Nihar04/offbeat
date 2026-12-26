
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { advanceStudioMission, matchesStudioProof, missionUnlocked, newStudioMission, STUDIO_MISSION_ID, STUDIO_REWARD_CR, STUDIO_REWARD_XP, verifyStudioProgress } from '../game/systems/studioMission'
import type { StudioMilestone, StudioMissionProgress } from '../game/systems/studioMission'
import type { StudioDraft } from './studioProjects'
import { applyPerformanceResult, newClubPerformance } from '../game/systems/clubRating'
import type { ClubPerformanceProfile, PerformanceRecord, RatingResult } from '../game/systems/clubRating'
import { advanceNightMission, canClaimNightMission, newNightMission, nightUnlocked, qualifiedNightScore, NIGHT_MISSION_ID, NIGHT_REWARD_XP, NIGHT_REWARD_CR } from '../game/systems/nightMission'
import type { NightMissionProgress, NightMilestone } from '../game/systems/nightMission'
import { canRestoreRelay, newRelayProgress, relayUnlocked, tuneRelayProgress, RELAY_MISSION_ID, RELAY_REWARD_XP, RELAY_REWARD_CR } from '../game/systems/relayMission'
import type { RelayProgress } from '../game/systems/relayMission'
import type { RelaySignalId } from '../game/systems/relayLayout'

export interface Player {
  id: string
  alias: string
  level: number
  xp: number
  credits: number
  createdAt: string
  completedMissions: string[]
  metCitizens: string[]
  discoveredLocations: string[]
  studioMission: StudioMissionProgress
  clubPerformance: ClubPerformanceProfile
  nightMission: NightMissionProgress
  relayMission: RelayProgress
}

interface PlayerState {
  player: Player | null

  inWorld: boolean
  enterWorld: (alias: string) => boolean
  resumeWorld: () => boolean
  leaveWorld: () => boolean
  replaceWorld: (ownerId: string, alias: string) => boolean

  completeMission: (
    missionId: string,
    xp: number,
    credits: number,
  ) => void

  recordStudioMilestone: (ownerId: string, milestone: StudioMilestone) => void
  verifyStudioPlayback: (ownerId: string, draft: StudioDraft, bars: number) => void
  completeStudioMission: (ownerId: string, draft: StudioDraft) => boolean

  recordClubPerformance: (ownerId: string, result: RatingResult) => PerformanceRecord | null

  recordNightMilestone: (ownerId: string, milestone: NightMilestone) => boolean
  completeNightMission: (ownerId: string) => boolean
  recordRelayEntry: (ownerId:string) => boolean
  tuneRelaySignal: (ownerId:string,id:RelaySignalId,channel:number) => boolean
  completeRelayMission: (ownerId:string,order:readonly string[]) => boolean

  meetCitizen: (citizenId: string) => void

  discoverLocation: (locationId: string) => void
}

export const PLAYER_STORAGE_KEY='offbeat-player-v1'
export const PLAYER_STORAGE_VERSION=7

function makePlayer(alias:string):Player|null {
  const cleanAlias=alias.trim().slice(0,20)
  if(!cleanAlias)return null
  return {
    id:crypto.randomUUID(),alias:cleanAlias,level:1,xp:0,credits:100,
    createdAt:new Date().toISOString(),completedMissions:[],metCitizens:[],discoveredLocations:[],
    studioMission:newStudioMission(),clubPerformance:newClubPerformance(),nightMission:newNightMission(),relayMission:newRelayProgress(),
  }
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set,get) => {
      // Zustand's localStorage persistence is synchronous, but its in-memory
      // update can happen before a storage exception. Roll back the session
      // transition if the checkpoint cannot be read back.
      function commitSession(next:Pick<PlayerState,'player'|'inWorld'>):boolean {
        const {player,inWorld}=get()
        let attempted=false
        try {
          // Do not replace a save that failed hydration or belongs to an
          // unexpected identity. Never write anything on a failed preflight.
          const previousRaw=localStorage.getItem(PLAYER_STORAGE_KEY)
          if(previousRaw!==null){
            const previous=JSON.parse(previousRaw)
            if(!previous||typeof previous.state!=='object'||previous.state===null||
              !Object.prototype.hasOwnProperty.call(previous.state,'player')||
              (previous.state.player!==null&&typeof previous.state.player?.id!=='string')||
              (previous.state.player?.id??null)!==(player?.id??null))throw new Error('Existing save could not be verified.')
          }
          attempted=true
          set(next)
          const raw=localStorage.getItem(PLAYER_STORAGE_KEY)
          const saved=raw?JSON.parse(raw):null
          if(saved?.version!==PLAYER_STORAGE_VERSION||
            saved.state?.inWorld!==next.inWorld||
            JSON.stringify(saved.state?.player)!==JSON.stringify(next.player))throw new Error('Save verification failed.')
          return true
        } catch(error) {
          if(attempted)try {set({player,inWorld})} catch { /* previous memory state was restored before persistence failed */ }
          console.error('OFFBEAT session checkpoint failed',error)
          return false
        }
      }
      return {
      player: null,

      inWorld: false,

      enterWorld: alias => {
        if(get().player)return false
        const player=makePlayer(alias)
        return !!player&&commitSession({player,inWorld:true})
      },

      resumeWorld: () => {
        const {player,inWorld}=get()
        return !!player&&(inWorld||commitSession({player,inWorld:true}))
      },

      // Save & exit only changes the view. The guest and all owner-keyed
      // data remain intact, including on a hard refresh of the menu.
      leaveWorld: () => {
        const {player,inWorld}=get()
        return !!player&&(!inWorld||commitSession({player,inWorld:false}))
      },

      // Called only after explicit replacement confirmation, while at menu.
      // Commit the new identity BEFORE deleting any old owner-keyed data.
      replaceWorld: (ownerId,alias) => {
        const {player,inWorld}=get()
        if(inWorld||!player||player.id!==ownerId)return false
        const next=makePlayer(alias)
        return !!next&&commitSession({player:next,inWorld:false})
      },

      completeMission: (
        missionId,
        xp,
        credits,
      ) => {
        set((state) => {
          if (!state.inWorld || !state.player || missionId === STUDIO_MISSION_ID || missionId === NIGHT_MISSION_ID || missionId === RELAY_MISSION_ID) return state

          if (
            state.player.completedMissions
              .includes(missionId)
          ) {
            return state
          }

          const totalXP =
            state.player.xp + xp

          return {
            player: {
              ...state.player,

              xp: totalXP,

              level:
                Math.floor(totalXP / 100) + 1,

              credits:
                state.player.credits + credits,

              completedMissions: [
                ...state.player.completedMissions,
                missionId,
              ],
            },
          }
        })
      },

      recordStudioMilestone: (ownerId, milestone) => {
        set(state => {
          const player = state.player
          if (!state.inWorld || !player || player.id !== ownerId || !missionUnlocked(player.completedMissions) || player.completedMissions.includes(STUDIO_MISSION_ID)) return state
          const previous = player.studioMission ?? newStudioMission()
          const progress = advanceStudioMission(previous, milestone)
          return progress === previous ? state : {player:{...player,studioMission:progress}}
        })
      },

      verifyStudioPlayback: (ownerId, draft, bars) => {
        set(state => {
          const player = state.player
          if (!state.inWorld || !player || player.id !== ownerId || !missionUnlocked(player.completedMissions) || player.completedMissions.includes(STUDIO_MISSION_ID)) return state
          const previous = player.studioMission ?? newStudioMission()
          const progress = verifyStudioProgress(previous, draft, bars)
          return progress === previous ? state : {player:{...player,studioMission:progress}}
        })
      },

      completeStudioMission: (ownerId, draft) => {
        let awarded = false
        set(state => {
          const player = state.player
          if (!state.inWorld || !player || player.id !== ownerId || !missionUnlocked(player.completedMissions) ||
              player.completedMissions.includes(STUDIO_MISSION_ID) || !matchesStudioProof(player.studioMission ?? newStudioMission(),draft)) return state
          const xp = player.xp + STUDIO_REWARD_XP
          awarded = true
          return {player:{...player,xp,level:Math.floor(xp/100)+1,credits:player.credits+STUDIO_REWARD_CR,
            completedMissions:[...player.completedMissions,STUDIO_MISSION_ID]}}
        })
        return awarded
      },

      recordClubPerformance: (ownerId,result) => {
        let receipt: PerformanceRecord | null = null
        set(state => {
          const player=state.player
          if(!state.inWorld||!player||player.id!==ownerId||!player.completedMissions.includes(STUDIO_MISSION_ID))return state
          const outcome=applyPerformanceResult(player.clubPerformance??newClubPerformance(),result,new Date().toISOString())
          if(!outcome)return state
          receipt=outcome.receipt
          const xp=player.xp+outcome.receipt.rewardXP
          return {player:{...player,clubPerformance:outcome.next,xp,level:Math.floor(xp/100)+1,
            credits:player.credits+outcome.receipt.rewardCR}}
        })
        return receipt
      },

      recordNightMilestone: (ownerId,milestone) => {
        let accepted=false
        set(state=>{
          const player=state.player
          if(!state.inWorld||!player||player.id!==ownerId||!nightUnlocked(player.completedMissions)||player.completedMissions.includes(NIGHT_MISSION_ID))return state
          const previous=player.nightMission??newNightMission()
          const next=advanceNightMission(previous,milestone)
          accepted=milestone==='entered'?next.entered:milestone==='checkedIn'?next.checkedIn:false
          return next===previous?state:{player:{...player,nightMission:next}}
        })
        return accepted
      },

      completeNightMission: ownerId => {
        let awarded=false
        set(state=>{
          const player=state.player
          if(!state.inWorld||!player||player.id!==ownerId)return state
          const progress=player.nightMission??newNightMission()
          if(!canClaimNightMission(player.completedMissions,progress,player.clubPerformance))return state
          const score=qualifiedNightScore(player.clubPerformance)
          if(score===null)return state
          const xp=player.xp+NIGHT_REWARD_XP
          awarded=true
          return {player:{...player,xp,level:Math.floor(xp/100)+1,credits:player.credits+NIGHT_REWARD_CR,
            nightMission:{...progress,completedScore:score},
            completedMissions:[...player.completedMissions,NIGHT_MISSION_ID]}}
        })
        return awarded
      },

      recordRelayEntry: ownerId => {
        const {player,inWorld}=get()
        if(!inWorld||!player||player.id!==ownerId||!relayUnlocked(player.completedMissions))return false
        const progress=player.relayMission??newRelayProgress()
        return progress.entered||commitSession({inWorld,player:{...player,relayMission:{...progress,entered:true}}})
      },

      tuneRelaySignal: (ownerId,id,channel) => {
        const {player,inWorld}=get()
        if(!inWorld||!player||player.id!==ownerId||!relayUnlocked(player.completedMissions)||player.completedMissions.includes(RELAY_MISSION_ID))return false
        const progress=player.relayMission??newRelayProgress()
        const next=tuneRelayProgress(progress,id,channel)
        if(next===progress)return false
        return commitSession({inWorld,player:{...player,relayMission:next}})
      },

      completeRelayMission: (ownerId,order) => {
        const {player,inWorld}=get()
        if(!inWorld||!player||player.id!==ownerId)return false
        const progress=player.relayMission??newRelayProgress()
        if(!canRestoreRelay(player.completedMissions,progress,order))return false
        const xp=player.xp+RELAY_REWARD_XP
        return commitSession({inWorld,player:{...player,xp,level:Math.floor(xp/100)+1,credits:player.credits+RELAY_REWARD_CR,completedMissions:[...player.completedMissions,RELAY_MISSION_ID]}})
      },

      meetCitizen: (citizenId) => {
        set((state) => {
          if (!state.inWorld || !state.player) return state

          if (
            state.player.metCitizens
              .includes(citizenId)
          ) {
            return state
          }

          return {
            player: {
              ...state.player,

              metCitizens: [
                ...state.player.metCitizens,
                citizenId,
              ],
            },
          }
        })
      },

      discoverLocation: (locationId) => {
        set((state) => {
          if (!state.inWorld || !state.player) return state

          if (
            state.player.discoveredLocations
              .includes(locationId)
          ) {
            return state
          }

          return {
            player: {
              ...state.player,

              discoveredLocations: [
                ...state.player.discoveredLocations,
                locationId,
              ],
            },
          }
        })
      },
      }
    },

    {
      name: PLAYER_STORAGE_KEY,

      version: PLAYER_STORAGE_VERSION,
      partialize: state => ({player:state.player,inWorld:state.inWorld}),

      migrate: (persistedState) => {
        const state =
          persistedState as Pick<
            PlayerState,
            'player' | 'inWorld'
          >

        if (state.player) {
          state.player.completedMissions ??= []
          state.player.metCitizens ??= []
          state.player.discoveredLocations ??= []
          state.player.studioMission ??= newStudioMission()
          state.player.clubPerformance ??= newClubPerformance()
          state.player.nightMission ??= newNightMission()
          state.player.relayMission ??= newRelayProgress()
        }

        // Pre-7A guests used to auto-enter the world when a player existed.
        state.inWorld=!!state.player&&(typeof state.inWorld==='boolean'?state.inWorld:true)
        return state
      },
    },
  ),
)
