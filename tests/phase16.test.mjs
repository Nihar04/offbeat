// Dependency-free tests for the new preference and input/event boundaries.
// Run from repository root: node --experimental-strip-types --test tests/phase16.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

const disk=new Map([['offbeat-player-v1','player'],['offbeat-soundvault-v1','vault'],['offbeat-studio-v1:fixture','projects']])
let refuseWrites=false
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>disk.get(key)??null,
  setItem(key,value){if(refuseWrites)throw new Error('Storage unavailable');disk.set(key,value)},
}})
const media=new EventTarget()
media.matches=false
globalThis.window={matchMedia:()=>media}
const prefs=await import('../src/preferences/preferences.ts')
const world=await import('../src/game/systems/worldEvents.ts')

test('preferences normalize malformed, unsupported and out-of-range input',()=>{
  assert.deepEqual(prefs.normalizePreferences(null),prefs.DEFAULT_PREFERENCES)
  assert.deepEqual(prefs.normalizePreferences({effects:'bad',gameVolume:'loud',motion:'bad'}),prefs.DEFAULT_PREFERENCES)
  assert.equal(prefs.normalizePreferences({gameVolume:-1}).gameVolume,0)
  assert.equal(prefs.normalizePreferences({gameVolume:120}).gameVolume,100)
  assert.equal(prefs.normalizePreferences({gameVolume:42.7}).gameVolume,43)
  assert.deepEqual(prefs.readPreferences({getItem:()=>'{broken'}),prefs.DEFAULT_PREFERENCES)
})
test('settings apply locally when persistence is denied, and never rewrite game data',()=>{
  assert.equal(prefs.updatePreferences({effects:'low',gameVolume:35,touchControls:'always'}),true)
  assert.equal(prefs.readPreferences(localStorage).gameVolume,35)
  refuseWrites=true
  assert.equal(prefs.updatePreferences({gameVolume:18}),false)
  assert.equal(prefs.getPreferences().gameVolume,18)
  assert.equal(prefs.readPreferences(localStorage).gameVolume,35)
  refuseWrites=false
  assert.equal(disk.get('offbeat-player-v1'),'player')
  assert.equal(disk.get('offbeat-soundvault-v1'),'vault')
  assert.equal(disk.get('offbeat-studio-v1:fixture'),'projects')
  prefs.updatePreferences(prefs.DEFAULT_PREFERENCES)
})
test('system or explicit reduced motion and subscriber cleanup',()=>{
  let calls=0
  const stop=prefs.subscribePreferences(()=>calls++)
  media.matches=true;media.dispatchEvent(new Event('change'))
  assert.equal(prefs.reducedMotion(),true)
  assert.equal(calls,1)
  media.matches=false
  prefs.updatePreferences({motion:'reduced'})
  assert.equal(prefs.reducedMotion(),true)
  assert.equal(calls,2)
  stop();prefs.updatePreferences(prefs.DEFAULT_PREFERENCES)
  assert.equal(calls,2)
  assert.equal(prefs.reducedMotion(),false)
})
test('stationary positions are deduplicated and spawn/wake can rebroadcast in each area',()=>{
  const cases=[
    ['genesis','player-position',world.publishPosition],
    ['crib','crib-position',world.publishCribPosition],
    ['club','club-position',world.publishClubPosition],
    ['relay','relay-position',world.publishRelayPosition],
  ]
  for(const [area,event,publish] of cases){
    const events=[];const listener=e=>events.push(e.detail)
    world.worldEvents.addEventListener(event,listener)
    for(let i=0;i<120;i++)publish(80,90)
    assert.equal(events.length,1)
    publish(81,90);publish(81,90,true)
    assert.equal(events.length,3)
    assert.deepEqual(world.lastPublishedPosition(area),{x:81,y:90})
    publish(Infinity,90)
    assert.equal(events.length,3)
    world.worldEvents.removeEventListener(event,listener)
  }
  world.clearPositionSnapshots()
  for(const [area] of cases)assert.equal(world.lastPublishedPosition(area),null)
})
test('input is blocked during transitions, dialogs, different area and suspended focus',()=>{
  world.worldInput.area='genesis'
  assert.equal(world.worldControlsBlocked('genesis'),false)
  assert.equal(world.worldControlsBlocked('relay'),true)
  world.worldInput.dialogueOpen=true;assert.equal(world.worldControlsBlocked('genesis'),true)
  world.worldInput.dialogueOpen=false;world.worldInput.transitioning=true
  assert.equal(world.worldControlsBlocked('genesis'),true)
  world.worldInput.transitioning=false;world.touchMovement.right=true;world.suspendWorldInput(true)
  assert.equal(world.touchMovement.right,false)
  assert.equal(world.worldControlsBlocked('genesis'),true)
  world.suspendWorldInput(false)
  assert.equal(world.worldControlsBlocked('genesis'),false)
})
