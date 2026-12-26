import { trackMotionTween } from './motionTweens'

import Phaser from 'phaser'
import { getPreferences,reducedMotion } from '../../preferences/preferences'
import { CITIZENS } from '../entities/citizens'
import { worldEvents } from './worldEvents'

interface RainDrop {
  x: number
  y: number
  speed: number
  length: number
}

interface Pulse {
  x: number
  y: number
  color: number
  radius: number
  life: number
}

export default class CityAtmosphere {
  private scene: Phaser.Scene

  private rainGraphics: Phaser.GameObjects.Graphics
  private pulseGraphics: Phaser.GameObjects.Graphics

  private drops: RainDrop[] = []
  private pulses: Pulse[] = []

  private lights: Phaser.GameObjects.Arc[] = []

  private soundEnergy = 0
  private rainElapsed=0
  private clearedForMotion=false
  private previousEnergy=-1
  private pulseWasActive=false

  constructor(scene: Phaser.Scene) {
    this.scene = scene

    this.createStreetDetails()
    this.createCitizens()

    this.pulseGraphics = scene.add
      .graphics()
      .setDepth(5)

    this.rainGraphics = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(30)

    for (let i = 0; i < 110; i++) {
      this.drops.push({
        x: Math.random() * 2000,
        y: Math.random() * 1200,
        speed: 250 + Math.random() * 350,
        length: 8 + Math.random() * 15,
      })
    }

    worldEvents.addEventListener(
      'sound-pulse',
      this.handlePulse,
    )

    scene.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      () => {
        worldEvents.removeEventListener(
          'sound-pulse',
          this.handlePulse,
        )
      },
    )
  }

  private handlePulse = (event: Event) => {
    const { x, y, color } = (
      event as CustomEvent<{
        x: number
        y: number
        color: number
      }>
    ).detail

    if(reducedMotion())return
    this.soundEnergy = 1
    if(this.pulses.length>21)this.pulses.splice(0,this.pulses.length-21)

    for (let i = 0; i < 3; i++) {
      this.pulses.push({
        x,
        y,
        color,
        radius: -i * 45,
        life: 1,
      })
    }
  }

  private createStreetDetails() {
    const graphics = this.scene.add.graphics()

    // Pedestrian crossings.
    graphics.fillStyle(0xb5b5c2, 0.25)

    for (let i = 0; i < 8; i++) {
      graphics.fillRect(
        800,
        610 + i * 23,
        65,
        12,
      )

      graphics.fillRect(
        1135,
        610 + i * 23,
        65,
        12,
      )
    }

    // Pavement details and illuminated panels.
    for (let x = 80; x < 2000; x += 120) {
      for (const y of [550, 850]) {
        graphics.fillStyle(0x303244)

        graphics.fillRoundedRect(
          x,
          y,
          45,
          12,
          3,
        )

        graphics.fillStyle(0x9875ff, 0.35)

        graphics.fillRect(
          x + 5,
          y + 4,
          35,
          3,
        )
      }
    }

    // Illuminated city infrastructure.
    const colors = [
      0x9875ff,
      0xc6ff48,
      0xff4f9a,
      0x48d8ff,
    ]

    for (let i = 0; i < 24; i++) {
      const x = 100 + (i % 12) * 160
      const y = i < 12 ? 580 : 820

      const light = this.scene.add.circle(
        x,
        y,
        5,
        colors[i % colors.length],
        0.7,
      )

      this.lights.push(light)

      trackMotionTween(this.scene,this.scene.tweens.add({
        targets: light,
        alpha: 0.3,
        duration: 1000 + i * 70,
        yoyo: true,
        repeat: -1,
      }))
    }

    // Environmental signage.
    const signs = [
      { x: 1000, y: 110, text: 'NORTH / SIGNAL DISTRICT' },
      { x: 1000, y: 1300, text: 'SOUTH / ARRIVAL ZONE' },
      { x: 180, y: 740, text: 'WEST / DISCOVERY' },
      { x: 1820, y: 740, text: 'EAST / CREATION' },
    ]

    signs.forEach((sign) => {
      this.scene.add
        .text(sign.x, sign.y, sign.text, {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#77798d',
        })
        .setOrigin(0.5)
    })
  }

  private createCitizens() {
    CITIZENS.forEach((citizen) => {
      const color = Phaser.Display.Color
        .HexStringToColor(citizen.color).color

      const shadow = this.scene.add.ellipse(
        0, 17, 30, 12, 0x000000, 0.5,
      )

      const legs = this.scene.add.rectangle(
        0, 12, 18, 15, 0x303244,
      )

      const jacket = this.scene.add.rectangle(
        0, 0, 25, 24, color,
      )

      const head = this.scene.add.circle(
        0, -19, 10, 0xd7b495,
      )

      const visor = this.scene.add.rectangle(
        0, -20, 21, 6, 0x09090e,
      )

      const visorLight = this.scene.add.rectangle(
        0, -20, 15, 2, color,
      )

      const body = this.scene.add.container(
        citizen.x,
        citizen.y,
        [
          shadow,
          legs,
          jacket,
          head,
          visor,
          visorLight,
        ],
      )

      body.setDepth(8)

      this.scene.add
        .text(
          citizen.x,
          citizen.y - 45,
          citizen.name,
          {
            fontFamily: 'monospace',
            fontSize: '12px',
            color: citizen.color,
            backgroundColor: '#09090e',
            padding: { x: 6, y: 4 },
          },
        )
        .setOrigin(0.5)
        .setDepth(9)

      trackMotionTween(this.scene,this.scene.tweens.add({
        targets: body,
        y: citizen.y - 3,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }))
    })
  }

  update(delta: number) {
    const dt = Math.min(delta, 50) / 1000

    if(reducedMotion()){
      if(!this.clearedForMotion){
        this.rainGraphics.clear()
        this.pulseGraphics.clear()
        this.pulses=[]
        this.pulseWasActive=false
        this.soundEnergy=0
        this.lights.forEach(light=>light.setScale(1))
        this.previousEnergy=0
        this.rainElapsed=0
        this.clearedForMotion=true
      }
      return
    }
    this.clearedForMotion=false
    const camera = this.scene.cameras.main
    const low=getPreferences().effects==='low'
    this.rainElapsed+=dt
    if(!low||this.rainElapsed>=.033){
      const rainDt=Math.min(.1,this.rainElapsed)
      this.rainElapsed=0
      this.rainGraphics.clear()
      this.rainGraphics.lineStyle(1,0xa8b8ff,0.13)
      const count=low?36:this.drops.length
      for(let i=0;i<count;i++){
        const drop=this.drops[i]
        drop.x-=drop.speed*rainDt*.2
        drop.y+=drop.speed*rainDt
        if(drop.y>camera.height+20||drop.x< -20||drop.x>camera.width+20){
          drop.x=Math.random()*camera.width;drop.y=-20
        }
        this.rainGraphics.lineBetween(drop.x,drop.y,drop.x-3,drop.y+drop.length)
      }
    }

    if(this.pulses.length||this.pulseWasActive)this.pulseGraphics.clear()
    this.pulseWasActive=this.pulses.length>0

    for (const pulse of this.pulses) {
      pulse.radius += 300 * dt

      if (pulse.radius < 0) continue

      pulse.life -= dt * 0.65

      if (pulse.life <= 0) continue

      this.pulseGraphics.lineStyle(
        3,
        pulse.color,
        pulse.life * 0.6,
      )

      this.pulseGraphics.strokeCircle(
        pulse.x,
        pulse.y,
        pulse.radius,
      )
    }

    this.pulses = this.pulses.filter(
      (pulse) => pulse.life > 0,
    )

    this.soundEnergy = Math.max(
      0,
      this.soundEnergy - dt * 0.7,
    )

    if(this.previousEnergy!==this.soundEnergy){
      this.previousEnergy=this.soundEnergy
      this.lights.forEach(light=>light.setScale(1+this.soundEnergy*2.5))
    }
  }
}
