import { useEffect } from 'react'
import { soundEngine } from '../audio/soundEngine'
import { sampleEngine } from '../audio/sampleEngine'
import usePreferences from './usePreferences'

// Device output controls sit outside musical save data and mix buses.
export default function PreferenceBridge(){
  const prefs=usePreferences()
  useEffect(()=>{
    const html=document.documentElement
    html.dataset.offbeatEffects=prefs.effects
    html.dataset.offbeatMotion=prefs.motion
    html.dataset.offbeatTouch=prefs.touchControls
    html.dataset.offbeatText=prefs.textSize
    soundEngine.setListeningLevel(prefs.gameVolume/100)
    sampleEngine.setListeningLevel(prefs.gameVolume/100)
  },[prefs])
  return null
}
