// Device preferences are deliberately separate from player, checkpoints and compositions.
export const PREFERENCES_KEY = 'offbeat-preferences-v1'
export interface Preferences {
  effects: 'standard' | 'low'
  motion: 'system' | 'reduced'
  gameVolume: number
  touchControls: 'auto' | 'always'
  textSize: 'standard' | 'large'
}
export const DEFAULT_PREFERENCES: Readonly<Preferences> = Object.freeze({
  effects: 'standard', motion: 'system', gameVolume: 100, touchControls: 'auto', textSize: 'standard',
})
export function normalizePreferences(value: unknown): Preferences {
  const v = value && typeof value === 'object' ? value as Partial<Preferences> : {}
  return {
    effects: v.effects === 'low' ? 'low' : 'standard',
    motion: v.motion === 'reduced' ? 'reduced' : 'system',
    gameVolume: typeof v.gameVolume === 'number' && Number.isFinite(v.gameVolume)
      ? Math.round(Math.min(100, Math.max(0, v.gameVolume))) : 100,
    touchControls: v.touchControls === 'always' ? 'always' : 'auto',
    textSize: v.textSize === 'large' ? 'large' : 'standard',
  }
}
type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>
export function readPreferences(storage: PreferenceStorage): Preferences {
  try {
    const raw = storage.getItem(PREFERENCES_KEY)
    return raw ? normalizePreferences(JSON.parse(raw)) : {...DEFAULT_PREFERENCES}
  } catch { return {...DEFAULT_PREFERENCES} }
}
function load(): Preferences {
  try { return readPreferences(localStorage) } catch { return {...DEFAULT_PREFERENCES} }
}
let current: Readonly<Preferences> = Object.freeze(load())
const listeners = new Set<() => void>()
const motionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

export function getPreferences() { return current }
export function reducedMotion() {
  return current.motion === 'reduced' || Boolean(motionQuery?.matches)
}
export function subscribePreferences(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function notify() { for (const listener of [...listeners]) listener() }
motionQuery?.addEventListener('change', notify)
export function updatePreferences(patch: Partial<Preferences>): boolean {
  current = Object.freeze(normalizePreferences({...current, ...patch}))
  let saved = true
  try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(current)) }
  catch { saved = false }
  notify()
  return saved
}
