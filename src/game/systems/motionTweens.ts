import Phaser from 'phaser'
import { reducedMotion, subscribePreferences } from '../../preferences/preferences'

// Only cosmetic tweens are registered here. Scene physics, interaction
// locations, scoring, audio clocks and timing remain untouched.
const groups=new WeakMap<Phaser.Scene,Set<Phaser.Tweens.Tween>>()
export function trackMotionTween(scene:Phaser.Scene,tween:Phaser.Tweens.Tween){
  let group=groups.get(scene)
  if(!group){
    group=new Set()
    groups.set(scene,group)
    const tweens=group
    let previous=reducedMotion()
    const unsubscribe=subscribePreferences(()=>{
      const still=reducedMotion()
      if(still===previous)return
      previous=still
      for(const t of tweens){if(still)t.pause();else t.resume()}
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{unsubscribe();tweens.clear();groups.delete(scene)})
  }
  group.add(tween)
  if(reducedMotion())tween.pause()
  return tween
}
