import { useSyncExternalStore } from 'react'
import { getPreferences, subscribePreferences } from './preferences'
export default function usePreferences() {
  return useSyncExternalStore(subscribePreferences,getPreferences,getPreferences)
}
