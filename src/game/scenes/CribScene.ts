import { getPreferences, reducedMotion } from '../../preferences/preferences'
import { trackMotionTween } from '../systems/motionTweens'
import Phaser from 'phaser'
import { sampleEngine } from '../../audio/sampleEngine'
import { readStudioSignal } from '../../audio/studioSignal'
import type { WorldLocation } from './GenesisScene'
import { CRIB_WIDTH, CRIB_HEIGHT, CRIB_SPAWN, CRIB_EQUIPMENT, CRIB_STATIONS, cribColor } from '../systems/cribLayout'
import { publishCribPosition, resetTouchMovement, touchMovement, worldInput, worldControlsBlocked, canUseWorldKeyboard } from '../systems/worldEvents'

interface CribCallbacks {
  onLocationChange: (location: WorldLocation | null) => void
  onInteract: (location: WorldLocation) => void
}

export default class CribScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private shadow!: Phaser.GameObjects.Ellipse
  private label!: Phaser.GameObjects.Text
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private keys!: Record<string, Phaser.Input.Keyboard.Key>
  private nearby: WorldLocation | null = null
  private lastPosition = 0
  private signalGlow!: Phaser.GameObjects.Graphics
  private signalSamples = new Uint8Array(512)
  private signalLevel = 0
  private lastSignalUpdate = -100
  private signalDrawn=false

  private alias: string
  private callbacks: CribCallbacks

  constructor(alias: string, callbacks: CribCallbacks) {
    super('CribScene')
    this.alias = alias
    this.callbacks = callbacks
  }

  create() {
    this.physics.world.setBounds(24, 24, CRIB_WIDTH - 48, CRIB_HEIGHT - 48)
    const ground = this.add.graphics()
    ground.fillStyle(0x10111a).fillRect(0, 0, CRIB_WIDTH, CRIB_HEIGHT)
    ground.lineStyle(1, 0x252638, 0.75)
    for (let x = 24; x < CRIB_WIDTH; x += 36) ground.lineBetween(x, 24, x, CRIB_HEIGHT - 24)
    for (let y = 24; y < CRIB_HEIGHT; y += 36) ground.lineBetween(24, y, CRIB_WIDTH - 24, y)
    ground.fillStyle(0x9875ff, .06).fillRoundedRect(310, 244, 280, 206, 12)
    ground.lineStyle(2, 0x9875ff, .35).strokeRoundedRect(310, 244, 280, 206, 12)
    ground.lineStyle(7, 0x454553).strokeRect(20, 20, CRIB_WIDTH - 40, CRIB_HEIGHT - 40)
    ground.lineStyle(3, 0x9875ff, .8).lineBetween(32, 30, CRIB_WIDTH - 32, 30)
    ground.fillStyle(0x09090e).fillRoundedRect(390, 604, 120, 28, 4)
    ground.lineStyle(2, 0xc6ff48).strokeRoundedRect(390, 604, 120, 28, 4)
    this.add.text(450, 618, 'GENESIS / EXIT', { fontFamily: 'monospace', fontSize: '13px', color: '#c6ff48' }).setOrigin(.5)

    const obstacles = this.physics.add.staticGroup()
    for (const item of CRIB_EQUIPMENT) {
      const { x, y, width: w, height: h, color, label } = item
      ground.fillStyle(0x050509, .6).fillRoundedRect(x-w/2+5, y-h/2+7, w, h, 8)
      ground.fillStyle(0x232431).fillRoundedRect(x-w/2, y-h/2, w, h, 8)
      ground.lineStyle(2, color, .8).strokeRoundedRect(x-w/2, y-h/2, w, h, 8)
      ground.fillStyle(0x0b0c14).fillRoundedRect(x-w/2+12, y-h/2+12, w-24, h-38, 5)
      if (label.startsWith('MONITOR')) {
        ground.fillStyle(0x292b3a).fillCircle(x, y-7, 23)
        ground.lineStyle(2, color, .85).strokeCircle(x, y-7, 23)
        ground.fillStyle(color, .55).fillCircle(x, y-7, 8)
      } else if (label === 'SYNTH STATION') {
        for (let i=0; i<14; i++) ground.fillStyle(0xe5e5ed).fillRect(x-91+i*13, y-24, 11, 35)
        for (let i=0; i<13; i++) if (![2,6,9].includes(i)) ground.fillStyle(0x09090e).fillRect(x-85+i*13, y-24, 8, 21)
      } else if (label === 'LIVE PADS' || label === 'SOUNDVAULT') {
        for (let i=0; i<12; i++) ground.fillStyle(color, .35+(i%3)*.25).fillRoundedRect(x-61+(i%4)*31, y-34+Math.floor(i/4)*22, 24, 16, 3)
      } else if (label === 'FREQUENCY CONSOLE') {
        // Decorative console display; live audio analysis appears in the React console.
        for (let i=0; i<40; i++) {
          const bar = 8 + Math.abs(Math.sin(i*.59)*Math.cos(i*.23))*36
          ground.fillStyle(color, .8).fillRect(x-120+i*6, y+6-bar, 4, bar)
        }
      }
      this.add.text(x, y+h/2-13, label, { fontFamily: 'monospace', fontSize: '12px', color: cribColor(color) }).setOrigin(.5)
      obstacles.add(this.add.rectangle(x, y, w, h, 0, 0))
    }
    for (const station of CRIB_STATIONS) {
      const ring = this.add.circle(station.x, station.y, 17, station.color, .08).setStrokeStyle(2, station.color, .8)
      this.add.circle(station.x, station.y, 5, station.color)
      trackMotionTween(this,this.tweens.add({ targets: ring, alpha: .3, scale: 1.35, duration: 1050, yoyo: true, repeat: -1 }))
    }
    this.signalGlow = this.add.graphics().setDepth(4)
    this.shadow = this.add.ellipse(CRIB_SPAWN.x, CRIB_SPAWN.y+20, 32, 14, 0, .5).setDepth(9)
    this.player = this.physics.add.sprite(CRIB_SPAWN.x, CRIB_SPAWN.y, 'offbeat-player').setDepth(10)
    this.player.setCollideWorldBounds(true).setSize(24, 20).setOffset(12, 26)
    this.physics.add.collider(this.player, obstacles)
    this.label = this.add.text(this.player.x, this.player.y-38, this.alias, {
      fontFamily: 'monospace', fontSize: '12px', color: '#c6ff48', backgroundColor: '#09090e', padding: { x: 6, y: 4 },
    }).setOrigin(.5).setDepth(11)
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E') as Record<string, Phaser.Input.Keyboard.Key>
    this.input.keyboard!.disableGlobalCapture()
    this.cameras.main.setBounds(0, 0, CRIB_WIDTH, CRIB_HEIGHT)
    this.cameras.main.startFollow(this.player, true, .12, .12)
    this.input.keyboard!.on('keydown-E', this.interact)
    this.events.on(Phaser.Scenes.Events.WAKE, this.activate)
    this.events.on(Phaser.Scenes.Events.SLEEP, this.sleep)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-E', this.interact)
      this.events.off(Phaser.Scenes.Events.WAKE, this.activate)
      this.events.off(Phaser.Scenes.Events.SLEEP, this.sleep)
      resetTouchMovement()
    })
    this.activate()
  }

  private activate = () => {
    this.signalLevel = 0
    this.lastSignalUpdate = -100
    this.signalGlow.clear()
    this.player.setPosition(CRIB_SPAWN.x, CRIB_SPAWN.y).setVelocity(0)
    this.shadow.setPosition(this.player.x, this.player.y+20)
    this.label.setPosition(this.player.x, this.player.y-38)
    this.input.keyboard?.resetKeys()
    resetTouchMovement()
    this.nearby = null
    this.callbacks.onLocationChange(null)
    worldInput.transitioning = false
    publishCribPosition(this.player.x, this.player.y, true)
    if(!reducedMotion())this.cameras.main.fadeIn(300)
  }

  private sleep = () => {
    this.signalLevel = 0
    this.signalGlow?.clear()
    this.player?.setVelocity(0)
    this.input.keyboard?.resetKeys()
    resetTouchMovement()
    this.nearby = null
    this.callbacks.onLocationChange(null)
  }

  private interact = (event: KeyboardEvent) => {
    if(event.repeat || event.ctrlKey || event.altKey || event.metaKey || !canUseWorldKeyboard(event.target) || worldControlsBlocked('crib'))return
    if (this.nearby) this.callbacks.onInteract(this.nearby)
  }

  private updateSignalLights(time: number) {
    if(reducedMotion()){
      if(this.signalDrawn){this.signalGlow.clear();this.signalDrawn=false}
      return
    }
    if (time-this.lastSignalUpdate<(getPreferences().effects==='low'?66:33)) return
    this.lastSignalUpdate=time
    const target=readStudioSignal(sampleEngine.getOutputAnalyser(),this.signalSamples)
    this.signalLevel+=(target-this.signalLevel)*(target > this.signalLevel ? .45 : .16)
    const level=this.signalLevel
    const glow=this.signalGlow
    if(this.signalDrawn||level>=.007)glow.clear()
    this.signalDrawn=level>=.007
    if(!this.signalDrawn)return
    // Subtle brightness/scale changes, rather than abrupt flashes.
    glow.fillStyle(0xc6ff48,level*.12).fillCircle(450,105,115+level*35)
    glow.fillStyle(0x9875ff,level*.11).fillCircle(160,105,55+level*22).fillCircle(740,105,55+level*22)
    glow.fillStyle(0x48d8ff,level*.10).fillCircle(122,300,56+level*25)
    glow.fillStyle(0xff4f9a,level*.10).fillCircle(778,300,56+level*25)
    glow.fillStyle(0xffbd59,level*.10).fillCircle(735,492,65+level*22)
    glow.lineStyle(2+level*2,0xc6ff48,level*.7).lineBetween(65,38,835,38)
    glow.lineStyle(2,0x9875ff,level*.6).strokeRoundedRect(310,244,280,206,12)
  }

  update(time: number) {
    this.updateSignalLights(time)
    // Fit the full room on larger screens; follow the player on narrow screens.
    const camera = this.cameras.main
    const zoom = Math.max(.65, Math.min(1, camera.width / CRIB_WIDTH, camera.height / CRIB_HEIGHT))
    if (Math.abs(camera.zoom - zoom) > .001) camera.setZoom(zoom)
    if(worldControlsBlocked('crib')) {
      this.player.setVelocity(0)
      return
    }
    const keyboardAllowed=canUseWorldKeyboard()
    const x = Number((keyboardAllowed&&(this.cursors.right.isDown||this.keys.D.isDown))||touchMovement.right)
      - Number((keyboardAllowed&&(this.cursors.left.isDown||this.keys.A.isDown))||touchMovement.left)
    const y = Number((keyboardAllowed&&(this.cursors.down.isDown||this.keys.S.isDown))||touchMovement.down)
      - Number((keyboardAllowed&&(this.cursors.up.isDown||this.keys.W.isDown))||touchMovement.up)
    const direction = new Phaser.Math.Vector2(x, y).normalize().scale(215)
    this.player.setVelocity(direction.x, direction.y)
    if (x) this.player.setFlipX(x<0)
    this.shadow.setPosition(this.player.x, this.player.y+20)
    this.label.setPosition(this.player.x, this.player.y-38)
    if (time-this.lastPosition > 80) {
      this.lastPosition = time
      publishCribPosition(this.player.x, this.player.y)
    }
    let nearest: WorldLocation | null = null
    let distance = 77
    for (const station of CRIB_STATIONS) {
      const d = Math.hypot(station.x-this.player.x, station.y-this.player.y)
      if (d < distance) { nearest = station; distance = d }
    }
    if (nearest?.id !== this.nearby?.id) {
      this.nearby = nearest
      this.callbacks.onLocationChange(nearest)
    }
  }
}
