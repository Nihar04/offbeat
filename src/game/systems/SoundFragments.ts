import { trackMotionTween } from './motionTweens'

import Phaser from 'phaser'

import {
  SOUND_FRAGMENTS,
} from '../entities/sounds'

import {
  useSoundStore,
} from '../../stores/soundStore'

export default class SoundFragments {
  constructor(scene: Phaser.Scene) {
    const markers = new Map<
      string,
      Phaser.GameObjects.Container
    >()

    SOUND_FRAGMENTS.forEach((sound) => {
      const color = Phaser.Display.Color
        .HexStringToColor(sound.color).color

      const aura = scene.add.circle(
        0,
        0,
        28,
        color,
        0.08,
      )

      const ring = scene.add.circle(
        0,
        0,
        19,
      )

      ring.setStrokeStyle(2, color, 0.7)

      const crystal = scene.add.rectangle(
        0,
        0,
        13,
        13,
        color,
      )

      crystal.setRotation(Math.PI / 4)

      const label = scene.add.text(
        0,
        -42,
        'UNKNOWN SIGNAL',
        {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: sound.color,
          backgroundColor: '#09090e',
          padding: {
            x: 5,
            y: 4,
          },
        },
      )

      label.setOrigin(0.5)

      const marker = scene.add.container(
        sound.x,
        sound.y,
        [aura, ring, crystal, label],
      )

      marker.setDepth(7)

      markers.set(sound.id, marker)

      trackMotionTween(scene,scene.tweens.add({
        targets: aura,
        scale: 1.6,
        alpha: 0.02,
        duration: 1200,
        yoyo: true,
        repeat: -1,
      }))

      trackMotionTween(scene,scene.tweens.add({
        targets: crystal,
        angle: 405,
        duration: 3000,
        repeat: -1,
      }))

      trackMotionTween(scene,scene.tweens.add({
        targets: marker,
        y: sound.y - 7,
        duration: 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }))
    })

    const refresh = () => {
      const captured =
        useSoundStore.getState().captured

      for (const [id, marker] of markers) {
        marker.setVisible(
          !captured.some(
            (item) => item.soundId === id,
          ),
        )
      }
    }

    refresh()

    const unsubscribe =
      useSoundStore.subscribe(refresh)

    scene.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      () => {
        unsubscribe()
        markers.clear()
      },
    )
  }
}
