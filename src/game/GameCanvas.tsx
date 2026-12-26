
import { useEffect, useRef } from 'react'
import Phaser from 'phaser'

import GenesisScene from './scenes/GenesisScene'
import CribScene from './scenes/CribScene'
import ClubScene from './scenes/ClubScene'
import RelayScene from './scenes/RelayScene'
import { resetTouchMovement, worldInput, clearPositionSnapshots, canUseWorldKeyboard, suspendWorldInput, worldControlsBlocked } from './systems/worldEvents'
import type { WorldArea } from './systems/worldEvents'

import type {
  WorldLocation,
} from './scenes/GenesisScene'

const SCENE_KEYS: Record<WorldArea, string> = { genesis: "GenesisScene", crib: "CribScene", club: "ClubScene", relay: "RelayScene" }

interface GameCanvasProps {
  alias: string
  area?: WorldArea
  stationOpen?: boolean

  onLocationChange: (
    location: WorldLocation | null,
  ) => void

  onInteract: (
    location: WorldLocation,
  ) => void
}

export default function GameCanvas({
  alias,
  area = 'genesis',
  stationOpen = false,
  onLocationChange,
  onInteract,
}: GameCanvasProps) {
  const containerRef =
    useRef<HTMLDivElement>(null)

  const gameRef = useRef<Phaser.Game | null>(null)

  const previousArea = useRef<WorldArea>("genesis")

  const callbacksRef = useRef({
    onLocationChange,
    onInteract,
  })

  useEffect(() => {
    callbacksRef.current = {
      onLocationChange,
      onInteract,
    }
  }, [onLocationChange, onInteract])

  useEffect(() => {
    const container = containerRef.current

    if (!container) return

    let game: Phaser.Game | null = null
    clearPositionSnapshots()
    suspendWorldInput(document.hidden || !document.hasFocus())
    previousArea.current = 'genesis'
    worldInput.area = 'genesis'
    worldInput.transitioning = false
    worldInput.dialogueOpen = false

    const resetInput=()=>{
      resetTouchMovement()
      if(game){
        for(const key of Object.values(SCENE_KEYS)){
          try { game.scene.getScene(key)?.input?.keyboard?.resetKeys() } catch { /* scene may still be booting */ }
        }
      }
    }
    const onBlur=()=>{suspendWorldInput(true);resetInput()}
    const onFocus=()=>{suspendWorldInput(document.hidden);resetInput()}
    const onVisibility=()=>{suspendWorldInput(document.hidden||!document.hasFocus());resetInput()}
    const onFocusIn=()=>{resetInput()}
    const onKey=(event:KeyboardEvent)=>{
      if(!event.ctrlKey&&!event.altKey&&!event.metaKey&&canUseWorldKeyboard(event.target)&&
         !worldControlsBlocked(worldInput.area)&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){
        event.preventDefault()
      }
    }
    window.addEventListener('blur',onBlur)
    window.addEventListener('focus',onFocus)
    document.addEventListener('visibilitychange',onVisibility)
    document.addEventListener('focusin',onFocusIn)
    window.addEventListener('keydown',onKey)
    // Deferring initialization prevents duplicate
    // canvases during React StrictMode checks.
    const timer = window.setTimeout(() => {
      const callbacks = {
        onLocationChange: (location: WorldLocation | null) => {
          callbacksRef.current
            .onLocationChange(location)
        },

        onInteract: (location: WorldLocation) => {
          callbacksRef.current
            .onInteract(location)
        },
      }
      const scene = new GenesisScene(alias, callbacks)
      const crib = new CribScene(alias, callbacks)
      const club = new ClubScene(alias, callbacks)
      const relay = new RelayScene(alias, callbacks)

      game = new Phaser.Game({
        type: Phaser.AUTO,

        parent: container,

        backgroundColor: '#11121c',

        scale: {
          mode: Phaser.Scale.RESIZE,
          width: container.clientWidth,
          height: container.clientHeight,
        },

        physics: {
          default: 'arcade',

          arcade: {
            gravity: {
              x: 0,
              y: 0,
            },

            debug: false,
          },
        },

        render: {
          antialias: true,
          roundPixels: true,
        },

        scene: [scene, crib, club, relay],
      })
      gameRef.current = game
    }, 0)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('blur',onBlur)
      window.removeEventListener('focus',onFocus)
      document.removeEventListener('visibilitychange',onVisibility)
      document.removeEventListener('focusin',onFocusIn)
      window.removeEventListener('keydown',onKey)
      clearPositionSnapshots()
      suspendWorldInput(false)
      game?.destroy(true)
      gameRef.current = null
      resetTouchMovement()
      worldInput.area = 'genesis'
      worldInput.transitioning = false
      worldInput.dialogueOpen = false
    }
  }, [alias])

  useEffect(() => {
    const game = gameRef.current
    if (!game || !worldInput.transitioning) return
    const from = previousArea.current
    if (from === area) return
    previousArea.current = area
    game.scene.getScene(SCENE_KEYS[from]).scene.switch(SCENE_KEYS[area])
  }, [area])

  useEffect(() => {
    const game = gameRef.current
    if (!game) return
    const keyboard = game.scene.getScene(SCENE_KEYS[area]).input?.keyboard
    keyboard?.resetKeys()
    keyboard?.disableGlobalCapture()
    resetTouchMovement()
  }, [area, stationOpen])

  return (
    <div
      ref={containerRef}
      className="game-canvas"
      role="region"
      tabIndex={0}
      onPointerDown={()=>containerRef.current?.focus({preventScroll:true})}
      aria-describedby="offbeat-game-controls"
      aria-label={area === 'crib' ? 'The Crib playable studio' : area === 'club' ? 'The Underground playable venue' : area === 'relay' ? 'The Relay playable district' : 'Genesis playable game world'}
    />
  )
}
