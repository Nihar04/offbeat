import { useEffect, useRef, useState } from 'react'
import { Settings, X } from 'lucide-react'
import { DEFAULT_PREFERENCES, updatePreferences } from '../../preferences/preferences'
import type { Preferences } from '../../preferences/preferences'
import usePreferences from '../../preferences/usePreferences'

export default function SettingsDialog({onClose}:{onClose:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const prefs = usePreferences()
  const [failed,setFailed] = useState(false)
  useEffect(()=>{
    const node=dialog.current
    if(node && !node.open)node.showModal()
    return ()=>{if(node?.open)node.close()}
  },[])
  function change(patch:Partial<Preferences>){setFailed(!updatePreferences(patch))}
  return <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-heading"
    onCancel={event=>{event.preventDefault();onClose()}}>
    <header className="settings-header">
      <div><span className="settings-kicker"><Settings size={15} aria-hidden="true"/> DEVICE PREFERENCES</span>
        <h1 id="settings-heading">Settings<span>.</span></h1></div>
      <button className="settings-button" type="button" onClick={onClose} autoFocus><X size={17} aria-hidden="true"/> Close</button>
    </header>
    <div className="settings-body">
      <section className="settings-section">
        <h2>Display</h2>
        <label className="settings-row"><span><strong>Visual effects</strong><small>Low reduces decorative graphics redraws and rain density without changing the map, movement or scoring.</small></span>
          <select value={prefs.effects} onChange={event=>change({effects:event.target.value==='low'?'low':'standard'})}><option value="standard">Standard</option><option value="low">Low</option></select>
        </label>
        <label className="settings-row"><span><strong>Motion</strong><small>Reduce decorative motion and fades. System follows your device's reduced-motion setting.</small></span>
          <select value={prefs.motion} onChange={event=>change({motion:event.target.value==='reduced'?'reduced':'system'})}><option value="system">System</option><option value="reduced">Reduced</option></select>
        </label>
        <label className="settings-row"><span><strong>Interface text</strong><small>Increase text size in the menu, dashboard and network pages.</small></span>
          <select value={prefs.textSize} onChange={event=>change({textSize:event.target.value==='large'?'large':'standard'})}><option value="standard">Standard</option><option value="large">Large</option></select>
        </label>
      </section>
      <section className="settings-section">
        <h2>Audio</h2>
        <label className="settings-volume"><span><strong>Game output volume</strong><output>{prefs.gameVolume}%</output></span>
          <input type="range" min={0} max={100} step={1} value={prefs.gameVolume} onChange={event=>change({gameVolume:Number(event.target.value)})}/>
        </label>
        <p>Changes what you hear in the game, not saved mix levels, performance scoring or exported WAVs. Published release and export previews retain their own audio controls.</p>
      </section>
      <section className="settings-section">
        <h2>Controls</h2>
        <label className="settings-row"><span><strong>On-screen movement</strong><small>Auto shows controls on touch devices. Always also shows them on a desktop.</small></span>
          <select value={prefs.touchControls} onChange={event=>change({touchControls:event.target.value==='always'?'always':'auto'})}><option value="auto">Auto</option><option value="always">Always</option></select>
        </label>
        <p>Click or tab to the game view, then use WASD or arrow keys to move and E to interact. The directional buttons also support holding Space or Enter.</p>
      </section>
      <div className="settings-footer">
        <p role="status">{failed?'Applied for this session; browser storage prevented saving.':'Changes apply immediately on this device. Your guest, checkpoint and public account are unchanged.'}</p>
        <button type="button" className="settings-button" onClick={()=>change(DEFAULT_PREFERENCES)}>Restore defaults</button>
      </div>
    </div>
  </dialog>
}
