import { idleCrowd } from './clubCrowd'
import type { CrowdSnapshot } from './clubCrowd'

// One scene is the producer. Both React views subscribe to this same immutable
// latest snapshot, so the booth and world HUD never simulate their own crowd.
let latest:CrowdSnapshot=idleCrowd()
const subscribers=new Set<()=>void>()
export function getCrowdSnapshot(){return latest}
export function subscribeCrowd(listener:()=>void){
  subscribers.add(listener)
  return ()=>{subscribers.delete(listener)}
}
export function publishCrowdSnapshot(frame:CrowdSnapshot){
  latest=frame
  for(const listener of subscribers)listener()
}
export function resetCrowdFeed(){publishCrowdSnapshot(idleCrowd())}
