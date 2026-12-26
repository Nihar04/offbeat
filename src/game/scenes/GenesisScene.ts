import { reducedMotion } from '../../preferences/preferences'
import { trackMotionTween } from '../systems/motionTweens'
import SoundFragments from '../systems/SoundFragments'
import Phaser from 'phaser'
import CityAtmosphere from '../systems/CityAtmosphere'
import { CLUB_ENTRANCE } from '../systems/clubLayout'
import { RELAY_ENTRANCE } from '../systems/relayLayout'

import {
  publishPosition,
  touchMovement,
  resetTouchMovement,
  worldInput,
  worldControlsBlocked,
  canUseWorldKeyboard,
} from '../systems/worldEvents'

export interface WorldLocation {
  id: string
  name: string
  description: string
  x: number
  y: number
  color: number
}

interface SceneCallbacks {
  onLocationChange: (
    location: WorldLocation | null,
  ) => void

  onInteract: (
    location: WorldLocation,
  ) => void
}

const WORLD_WIDTH = 2000
const WORLD_HEIGHT = 1400

const LOCATIONS: WorldLocation[] = [
  CLUB_ENTRANCE,
  RELAY_ENTRANCE,
  {
    id: 'frequency-core',
    name: 'The Frequency Core',
    description:
      'An ancient transmitter waiting to be awakened.',
    x: 1000,
    y: 700,
    color: 0xc6ff48,
  },
  {
    id: 'frequency-lab',
    name: 'Frequency Lab',
    description:
      'The science behind every sound.',
    x: 440,
    y: 510,
    color: 0x9875ff,
  },
  {
    id: 'underground',
    name: 'The Underground',
    description:
      'Meet the citizen who understands underground DJ culture.',
    x: 1560,
    y: 510,
    color: 0xff4f9a,
  },
  {
    id: 'sample-street',
    name: 'Sample Street',
    description:
      'Every ordinary noise has a hidden rhythm.',
    x: 440,
    y: 900,
    color: 0x48d8ff,
  },
  {
    id: 'your-crib',
    name: 'Your Crib',
    description:
      'Your private studio. Enter to create music.',
    x: 1560,
    y: 900,
    color: 0xffbd59,
  },
]

export default class GenesisScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite

  private cursors!:
    Phaser.Types.Input.Keyboard.CursorKeys

  private keys!: Record<
    string,
    Phaser.Input.Keyboard.Key
  >

  private obstacles!:
    Phaser.Physics.Arcade.StaticGroup

  private nearby: WorldLocation | null = null

  private playerShadow!:
    Phaser.GameObjects.Ellipse

  private playerLabel!:
    Phaser.GameObjects.Text

  private callbacks: SceneCallbacks
  private alias: string
  private atmosphere!: CityAtmosphere
  private lastPositionUpdate = 0

  constructor(
    alias: string,
    callbacks: SceneCallbacks,
  ) {
    super('GenesisScene')

    this.alias = alias
    this.callbacks = callbacks
  }

  create() {
    this.physics.world.setBounds(
      0,
      0,
      WORLD_WIDTH,
      WORLD_HEIGHT,
    )

    this.createGround()

    this.obstacles =
      this.physics.add.staticGroup()

    this.createBuildings()
    this.createStreetlights()
    this.createLocations()
    this.createPlayerTexture()
    this.atmosphere = new CityAtmosphere(this)
    new SoundFragments(this)

    this.playerShadow = this.add.ellipse(
      1000,
      940,
      32,
      14,
      0x000000,
      0.5,
    )

    this.player = this.physics.add.sprite(
      1000,
      920,
      'offbeat-player',
    )

    this.player.setDepth(10)
    this.player.setCollideWorldBounds(true)
    this.player.setSize(24, 20)
    this.player.setOffset(12, 26)

    this.playerLabel = this.add
      .text(1000, 885, this.alias, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#c6ff48',
        backgroundColor: '#09090e',
        padding: {
          x: 6,
          y: 4,
        },
      })
      .setOrigin(0.5)
      .setDepth(11)

    this.physics.add.collider(
      this.player,
      this.obstacles,
    )

    this.cursors =
      this.input.keyboard!.createCursorKeys()

    this.keys = this.input.keyboard!.addKeys(
      'W,A,S,D,E',
    ) as Record<
      string,
      Phaser.Input.Keyboard.Key
    >
    this.input.keyboard!.disableGlobalCapture()

    this.cameras.main.setBounds(
      0,
      0,
      WORLD_WIDTH,
      WORLD_HEIGHT,
    )

    this.cameras.main.startFollow(
      this.player,
      true,
      0.09,
      0.09,
    )

    this.cameras.main.setZoom(1)

    if(!reducedMotion())this.cameras.main.fadeIn(700)

    this.input.keyboard!.on(
      'keydown-E',
      (event: KeyboardEvent) => { if (!event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && canUseWorldKeyboard(event.target)) this.interact() },
    )

    const onSleep = () => {
      this.player.setVelocity(0)
      this.input.keyboard?.resetKeys()
      resetTouchMovement()
      this.nearby = null
      this.callbacks.onLocationChange(null)
    }
    const onWake = () => {
      this.input.keyboard?.resetKeys()
      resetTouchMovement()
      this.nearby = null
      this.callbacks.onLocationChange(null)
      worldInput.transitioning = false
      publishPosition(this.player.x, this.player.y, true)
      if(!reducedMotion())this.cameras.main.fadeIn(300)
    }
    publishPosition(this.player.x, this.player.y, true)
    this.events.on(Phaser.Scenes.Events.SLEEP, onSleep)
    this.events.on(Phaser.Scenes.Events.WAKE, onWake)

    this.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      () => {
        this.input.keyboard?.removeAllListeners(
          'keydown-E',
        )
        this.events.off(Phaser.Scenes.Events.SLEEP, onSleep)
        this.events.off(Phaser.Scenes.Events.WAKE, onWake)
        resetTouchMovement()
        worldInput.dialogueOpen = false
      },
    )
  }

  private createGround() {
    const ground = this.add.graphics()

    ground.fillStyle(0x11121c)
    ground.fillRect(
      0,
      0,
      WORLD_WIDTH,
      WORLD_HEIGHT,
    )

    ground.lineStyle(1, 0x252638, 0.5)

    for (
      let x = 0;
      x <= WORLD_WIDTH;
      x += 40
    ) {
      ground.lineBetween(
        x,
        0,
        x,
        WORLD_HEIGHT,
      )
    }

    for (
      let y = 0;
      y <= WORLD_HEIGHT;
      y += 40
    ) {
      ground.lineBetween(
        0,
        y,
        WORLD_WIDTH,
        y,
      )
    }

    // Main horizontal road.
    ground.fillStyle(0x222432)

    ground.fillRect(
      0,
      590,
      WORLD_WIDTH,
      220,
    )

    // Main vertical road.
    ground.fillRect(
      890,
      0,
      220,
      WORLD_HEIGHT,
    )

    ground.lineStyle(3, 0x45465a)

    ground.lineBetween(
      0,
      590,
      WORLD_WIDTH,
      590,
    )

    ground.lineBetween(
      0,
      810,
      WORLD_WIDTH,
      810,
    )

    ground.lineBetween(
      890,
      0,
      890,
      WORLD_HEIGHT,
    )

    ground.lineBetween(
      1110,
      0,
      1110,
      WORLD_HEIGHT,
    )

    // Dashed road markings.
    ground.fillStyle(0x77798d, 0.4)

    for (
      let x = 0;
      x < WORLD_WIDTH;
      x += 90
    ) {
      if (x < 850 || x > 1150) {
        ground.fillRect(x, 698, 42, 4)
      }
    }

    for (
      let y = 0;
      y < WORLD_HEIGHT;
      y += 90
    ) {
      if (y < 550 || y > 850) {
        ground.fillRect(998, y, 4, 42)
      }
    }

    // Central plaza.
    ground.fillStyle(0x191b29)
    ground.fillCircle(1000, 700, 155)

    ground.lineStyle(2, 0x9875ff, 0.4)
    ground.strokeCircle(1000, 700, 155)

    ground.lineStyle(1, 0xc6ff48, 0.3)
    ground.strokeCircle(1000, 700, 120)

    // District boundary.
    ground.lineStyle(8, 0x9875ff, 0.3)

    ground.strokeRect(
      4,
      4,
      WORLD_WIDTH - 8,
      WORLD_HEIGHT - 8,
    )
  }

  private createBuildings() {
    this.createBuilding(
      440,
      310,
      520,
      300,
      0x9875ff,
      'FREQUENCY LAB',
      '01 / SCIENCE',
    )

    this.createBuilding(
      1560,
      310,
      520,
      300,
      0xff4f9a,
      'THE UNDERGROUND',
      '02 / PERFORMANCE',
    )

    this.createBuilding(
      440,
      1090,
      520,
      300,
      0x48d8ff,
      'SAMPLE STREET',
      '03 / DISCOVERY',
    )

    this.createBuilding(
      1560,
      1090,
      520,
      300,
      0xffbd59,
      'YOUR CRIB',
      '04 / CREATION',
    )
  }

  private createBuilding(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
    title: string,
    subtitle: string,
  ) {
    const graphics = this.add.graphics()

    const left = x - width / 2
    const top = y - height / 2

    // Building shadow.
    graphics.fillStyle(0x050509, 0.7)

    graphics.fillRoundedRect(
      left + 15,
      top + 20,
      width,
      height,
      8,
    )

    // Building structure.
    graphics.fillStyle(0x1a1c2b)

    graphics.fillRoundedRect(
      left,
      top,
      width,
      height,
      8,
    )

    graphics.lineStyle(3, color, 0.7)

    graphics.strokeRoundedRect(
      left,
      top,
      width,
      height,
      8,
    )

    // Roof panel.
    graphics.fillStyle(color, 0.07)

    graphics.fillRect(
      left + 20,
      top + 20,
      width - 40,
      height - 75,
    )

    // Illuminated windows.
    for (let i = 0; i < 8; i++) {
      const windowX = left + 28 + i * 59

      graphics.fillStyle(color, 0.1)

      graphics.fillRect(
        windowX - 4,
        top + 32,
        46,
        72,
      )

      graphics.fillStyle(color, 0.5)

      graphics.fillRect(
        windowX,
        top + 36,
        38,
        64,
      )
    }

    // Roof machinery.
    for (let i = 0; i < 4; i++) {
      graphics.fillStyle(0x10111b)

      graphics.fillRoundedRect(
        left + 40 + i * 115,
        top + 135,
        85,
        65,
        5,
      )

      graphics.lineStyle(1, color, 0.4)

      graphics.strokeRoundedRect(
        left + 40 + i * 115,
        top + 135,
        85,
        65,
        5,
      )
    }

    // Neon entrance strip.
    graphics.fillStyle(color, 0.8)

    graphics.fillRect(
      x - 45,
      y + height / 2 - 8,
      90,
      8,
    )

    this.add
      .text(
        x,
        y + height / 2 - 55,
        title,
        {
          fontFamily: 'Arial',
          fontSize: '25px',
          fontStyle: 'bold',
          color:
            '#' +
            color.toString(16).padStart(6, '0'),
        },
      )
      .setOrigin(0.5)

    this.add
      .text(
        x,
        y + height / 2 - 28,
        subtitle,
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#92929f',
        },
      )
      .setOrigin(0.5)

    // Invisible physical collision body.
    const collision = this.add.rectangle(
      x,
      y,
      width,
      height,
      0x000000,
      0,
    )

    this.obstacles.add(collision)
  }

  private createStreetlights() {
    const lights = this.add.graphics()

    for (
      let x = 100;
      x < WORLD_WIDTH;
      x += 200
    ) {
      if (x > 850 && x < 1150) continue

      for (const y of [565, 835]) {
        lights.fillStyle(0x9875ff, 0.025)
        lights.fillCircle(x, y, 40)

        lights.fillStyle(0x9875ff, 0.08)
        lights.fillCircle(x, y, 24)

        lights.fillStyle(0x9875ff, 0.2)
        lights.fillCircle(x, y, 12)

        lights.fillStyle(0xc5b5ff)
        lights.fillCircle(x, y, 4)
      }
    }
  }

  private createLocations() {
    LOCATIONS.forEach((location) => {
      const isCore =
        location.id === 'frequency-core'

      const radius = isCore ? 42 : 23

      const outerRing = this.add.circle(
        location.x,
        location.y,
        radius + 15,
        location.color,
        0.04,
      )

      outerRing.setStrokeStyle(
        2,
        location.color,
        0.5,
      )

      const innerRing = this.add.circle(
        location.x,
        location.y,
        radius,
        location.color,
        0.12,
      )

      innerRing.setStrokeStyle(
        2,
        location.color,
        0.9,
      )

      this.add.circle(
        location.x,
        location.y,
        isCore ? 14 : 7,
        location.color,
      )

      trackMotionTween(this,this.tweens.add({
        targets: outerRing,
        scale: 1.25,
        alpha: 0.35,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }))

      this.add
        .text(
          location.x,
          location.y + radius + 28,
          isCore
            ? 'FREQUENCY CORE'
            : location.id === 'your-crib' ? 'STUDIO ENTRANCE' : location.id === CLUB_ENTRANCE.id ? 'CLUB ENTRANCE' : location.id === RELAY_ENTRANCE.id ? 'RELAY TRANSIT' : 'DISCOVERY POINT',
          {
            fontFamily: 'monospace',
            fontSize: '12px',
            color: '#e5e5ed',
            backgroundColor: '#09090e',
            padding: {
              x: 6,
              y: 4,
            },
          },
        )
        .setOrigin(0.5)
    })
  }

  private createPlayerTexture() {
    const graphics = this.add.graphics()

    // Shoes.
    graphics.fillStyle(0xeeeeee)
    graphics.fillRoundedRect(12, 39, 10, 7, 2)
    graphics.fillRoundedRect(26, 39, 10, 7, 2)

    // Trousers.
    graphics.fillStyle(0x272839)
    graphics.fillRect(14, 30, 20, 12)

    // Oversized jacket.
    graphics.fillStyle(0x9875ff)

    graphics.fillRoundedRect(
      10,
      19,
      28,
      20,
      5,
    )

    // Jacket accent.
    graphics.fillStyle(0xc6ff48)
    graphics.fillRect(21, 23, 6, 13)

    // Head.
    graphics.fillStyle(0xe4b99b)
    graphics.fillCircle(24, 13, 10)

    // Hair.
    graphics.fillStyle(0x24202d)

    graphics.fillRoundedRect(
      14,
      3,
      20,
      10,
      4,
    )

    // Headphones.
    graphics.lineStyle(3, 0xc6ff48)
    graphics.strokeCircle(24, 12, 11)

    graphics.fillStyle(0xc6ff48)
    graphics.fillRoundedRect(10, 10, 5, 11, 2)
    graphics.fillRoundedRect(33, 10, 5, 11, 2)

    graphics.generateTexture(
      'offbeat-player',
      48,
      48,
    )

    graphics.destroy()
  }

  public interact() {
  if (worldControlsBlocked('genesis')) return

  if (this.nearby) {
    this.callbacks.onInteract(this.nearby)
  }
}


update(time: number, delta: number) {
  if (!this.player) return

  this.atmosphere?.update(delta)

  if (worldControlsBlocked('genesis')) {
    this.player.setVelocity(0, 0)
    return
  }

  const keyboardAllowed = canUseWorldKeyboard()
  const speed = 245

  let velocityX = 0
  let velocityY = 0

  if (
    (keyboardAllowed && (this.cursors.left.isDown || this.keys.A.isDown)) ||
    touchMovement.left
  ) {
    velocityX -= 1
  }

  if (
    (keyboardAllowed && (this.cursors.right.isDown || this.keys.D.isDown)) ||
    touchMovement.right
  ) {
    velocityX += 1
  }

  if (
    (keyboardAllowed && (this.cursors.up.isDown || this.keys.W.isDown)) ||
    touchMovement.up
  ) {
    velocityY -= 1
  }

  if (
    (keyboardAllowed && (this.cursors.down.isDown || this.keys.S.isDown)) ||
    touchMovement.down
  ) {
    velocityY += 1
  }

  const direction = new Phaser.Math.Vector2(
    velocityX,
    velocityY,
  )

  if (direction.lengthSq() > 0) {
    direction.normalize().scale(speed)
  }

  this.player.setVelocity(
    direction.x,
    direction.y,
  )

  if (velocityX !== 0) {
    this.player.setFlipX(velocityX < 0)
  }

  const moving =
    velocityX !== 0 || velocityY !== 0

  this.player.setScale(
    1,
    moving && !reducedMotion()
      ? 1 + Math.sin(time / 80) * 0.04
      : 1,
  )

  this.playerShadow.setPosition(
    this.player.x,
    this.player.y + 20,
  )

  this.playerLabel.setPosition(
    this.player.x,
    this.player.y - 38,
  )

  if (time - this.lastPositionUpdate > 80) {
    publishPosition(
      this.player.x,
      this.player.y,
    )

    this.lastPositionUpdate = time
  }

  let nearest: WorldLocation | null = null
  let nearestDistance = 110

  for (const location of LOCATIONS) {
    const distance =
      Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        location.x,
        location.y,
      )

    if (distance < nearestDistance) {
      nearestDistance = distance
      nearest = location
    }
  }

  if (nearest?.id !== this.nearby?.id) {
    this.nearby = nearest

    this.callbacks.onLocationChange(
      nearest,
    )
  }
}
}
