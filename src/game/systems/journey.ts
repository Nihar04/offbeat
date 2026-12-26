// Derived guidance only. This module never writes a save, claims a reward,
// mutates a player, moves a character or starts the audio engine.
import type { Player } from '../../stores/playerStore'
import type { Composition } from '../../stores/studioProjects'
import type { WorldArea } from './worldEvents'
import { ownsDraft } from '../../stores/studioProjects'
import { SOUND_FRAGMENTS } from '../entities/sounds'
import { CITIZENS, getCitizen } from '../entities/citizens'
import { STORY_MISSIONS } from './sonicPassport'
import { CRIB_STATIONS, CRIB_EXIT } from './cribLayout'
import { CLUB_ENTRANCE, CLUB_STATIONS } from './clubLayout'
import { RELAY_ENTRANCE, RELAY_EXIT, RELAY_CONSOLE, RELAY_SIGNALS, RELAY_SIGNAL_IDS } from './relayLayout'
import { relayStage } from './relayMission'
import { nightMissionStage, NIGHT_REQUIRED_SCORE } from './nightMission'
import { REQUIRED_BARS, REQUIRED_TRACKS } from './studioMission'
import { gradeForScore } from './clubRating'

export interface MapWaypoint { x:number;y:number;label:string }
export interface JourneyObjective { title:string;detail:string;area:WorldArea|null;target:MapWaypoint|null }
export type JourneyVault={ownerId:string|null;captured:readonly {soundId:string}[]}
export const AREA_NAMES:Record<WorldArea,string>={genesis:'Genesis',crib:'The Crib',club:'The Underground',relay:'The Relay'}
// The five existing Genesis landmark coordinates match the Phase 8 scene.
// Other stations and sound fragments use the existing authoritative layouts.
const genesis=[
  { id:'frequency-core',x:1000,y:700,label:'Frequency Core' },
  { id:'frequency-lab',x:440,y:510,label:'Frequency Lab' },
  { id:'underground',x:1560,y:510,label:'Underground citizen' },
  { id:'sample-street',x:440,y:900,label:'Sample Street' },
  { id:'your-crib',x:1560,y:900,label:'Your Crib' },
] as const
export const GENESIS_LANDMARK_IDS=genesis.map(x=>x.id)
const marker=(location:{x:number;y:number;name:string}):MapWaypoint=>({x:location.x,y:location.y,label:location.name})
const cribConsole=()=>{const station=CRIB_STATIONS.find(s=>s.id==='crib-console');return station?marker(station):null}
const clubStation=(id:string)=>{const station=CLUB_STATIONS.find(s=>s.id===id);return station?marker(station):null}
const areaExits:Record<Exclude<WorldArea,'genesis'>,MapWaypoint|null>={
  crib:marker(CRIB_EXIT),club:clubStation('club-exit'),relay:marker(RELAY_EXIT),
}
const entrances:Record<Exclude<WorldArea,'genesis'>,MapWaypoint>={
  crib:genesis[4],club:marker(CLUB_ENTRANCE),relay:marker(RELAY_ENTRANCE),
}
const objective=(title:string,detail:string,area:WorldArea|null,target:MapWaypoint|null):JourneyObjective=>({title,detail,area,target})
type MissionStatus='complete'|'active'|'locked'
export interface JourneyMission {id:string;number:string;name:string;status:MissionStatus}
export interface JourneyProgress{
  missions:JourneyMission[];completed:number;total:number;next:JourneyMission|null;objective:JourneyObjective
  citizensMet:number;citizenTotal:number;capturedCount:number|null;soundTotal:number;locations:number;locationTotal:number
  aligned:number;relayTotal:number;xpWithin:number;xpToNext:number
}
export function ownedSoundIds(player:Player,vault:JourneyVault):string[]|null{
  if(vault.ownerId!==player.id)return null
  return SOUND_FRAGMENTS.filter(sound=>vault.captured.some(x=>x.soundId===sound.id)).map(sound=>sound.id)
}
function getObjective(player:Player,next:JourneyMission|null,sounds:string[]|null):JourneyObjective{
  if(!next)return objective('Your story is complete','Keep exploring, save another composition, improve your rated set or share an original release when you are ready.',null,null)
  switch(next.id){
    case 'first-frequency':
      return objective('Activate the Frequency Core','Walk to the glowing transmitter in the central plaza. Press E (or tap Interact) to restore the first signal. If audio is unavailable, try interacting again.','genesis',genesis[0])
    case 'voices-of-genesis':{
      const missing=CITIZENS.find(c=>!player.metCitizens.includes(c.id))
      if(!missing)return objective('Complete the citizen mission','All citizens have been met. Return to Genesis and let the existing mission tracker update.','genesis',null)
      const site=genesis.slice(1,4).find(s=>getCitizen(s.id)?.id===missing.id)
      return objective('Meet '+missing.name,'Approach the citizen'+(site?' at '+site.label:'')+' and finish the entire conversation; closing the dialogue early does not complete it.','genesis',site??null)
    }
    case 'hunt-the-unheard':{
      if(sounds===null)return objective('Check your SoundVault','Return to Genesis and wait for the sound hunter to load your current guest’s collection. Your previous guest’s sounds are not counted.','genesis',null)
      const missing=SOUND_FRAGMENTS.find(s=>!sounds.includes(s.id))
      return missing?objective('Capture '+missing.name,missing.hint+' Use the Sound Hunting panel when the signal is in range. Capture all '+SOUND_FRAGMENTS.length+' fragments.','genesis',marker(missing)):
        objective('Complete the sound hunt','All sound fragments are captured. Return to Genesis and let the existing mission tracker update.','genesis',null)
    }
    case 'make-your-frequency':{
      const p=player.studioMission
      if(!p.entered)return objective('Enter The Crib','Find Your Crib near the southeast side of Genesis and interact.','genesis',genesis[4])
      if(!p.consoleOpened)return objective('Open the Frequency Console','Approach the console station at the north side of The Crib and interact.','crib',cribConsole())
      if(!p.arranged)return objective('Arrange '+REQUIRED_TRACKS+' audible tracks','Use captured sounds, enable steps and keep the track and master volumes above zero. Turn global mute off; respect the mixer’s mute and solo settings.','crib',cribConsole())
      if(!p.verifiedDraftKey)return objective('Play '+REQUIRED_BARS+' complete bars','Play the unchanged qualified arrangement for '+REQUIRED_BARS+' consecutive full bars. Editing or stopping restarts the verification.','crib',cribConsole())
      return objective('Save the verified composition','Name and save the exact verified draft. If it changed or you reopened the Studio, verify the current arrangement again before saving.','crib',cribConsole())
    }
    case 'own-the-night':{
      const stage=nightMissionStage(player.completedMissions,player.nightMission,player.clubPerformance)
      if(stage==='enter')return objective('Enter The Underground','Find the pink Underground Entrance east of the Underground citizen.','genesis',marker(CLUB_ENTRANCE))
      if(stage==='check-in')return objective('Check in at the venue','Walk to the amber check-in marker on the southwest side of the club and interact.','club',clubStation('club-check-in'))
      if(stage==='perform')return objective('Finish a rated DJ set','At the DJ Booth, choose a saved composition and finish a 12-bar rated set with at least '+NIGHT_REQUIRED_SCORE+'/100. Practice does not count.','club',clubStation('club-dj'))
      if(stage==='claim')return objective('Claim your Headliner reward','Return to the amber check-in station and claim your qualified performance.','club',clubStation('club-check-in'))
      return objective('Reach the venue','Complete Make Your Frequency before venue access.','genesis',marker(CLUB_ENTRANCE))
    }
    case 'beyond-the-static':{
      const stage=relayStage(player.completedMissions,player.relayMission)
      if(stage==='enter')return objective('Enter The Relay','Find the cyan Relay Transit Gate on the south side of Genesis.','genesis',marker(RELAY_ENTRANCE))
      if(stage==='tune'){
        const signal=RELAY_SIGNALS.find(s=>!player.relayMission.tuned.includes(s.id))
        if(signal)return objective('Align '+signal.station.name,signal.hint+' Interact, tune the channel until the signal reaches full strength, then confirm its alignment.','relay',marker(signal.station))
      }
      if(stage==='restore')return objective('Restore the transmission','Return to the Transmission Console. Use the three aligned signals and the console’s sequence clues to restore the relay.','relay',marker(RELAY_CONSOLE))
      return objective('Reach the transit gate','Complete Own the Night before travelling to District 01.','genesis',marker(RELAY_ENTRANCE))
    }
    default:return objective('Explore Genesis','Follow the existing story mission cards.','genesis',null)
  }
}
export function deriveJourney(player:Player,vault:JourneyVault):JourneyProgress{
  const first=STORY_MISSIONS.find(m=>!player.completedMissions.includes(m.id))
  const missions:JourneyMission[]=STORY_MISSIONS.map<JourneyMission>(m=>({...m,status:player.completedMissions.includes(m.id)?'complete':m.id===first?.id?'active':'locked'}))
  const next=missions.find(m=>m.status==='active')??null,sounds=ownedSoundIds(player,vault)
  const xpWithin=player.xp%100
  return {missions,completed:missions.filter(m=>m.status==='complete').length,total:missions.length,next,objective:getObjective(player,next,sounds),
    citizensMet:CITIZENS.filter(c=>player.metCitizens.includes(c.id)).length,citizenTotal:CITIZENS.length,capturedCount:sounds?.length??null,soundTotal:SOUND_FRAGMENTS.length,
    locations:GENESIS_LANDMARK_IDS.filter(id=>player.discoveredLocations.includes(id)).length,locationTotal:GENESIS_LANDMARK_IDS.length,
    aligned:RELAY_SIGNAL_IDS.filter(id=>player.relayMission.tuned.includes(id)).length,relayTotal:RELAY_SIGNAL_IDS.length,
    xpWithin,xpToNext:100-xpWithin}
}
export function routeForArea(goal:JourneyObjective,current:WorldArea):{waypoint:MapWaypoint|null;hint:string}{
  const area=goal.area
  if(!area)return {waypoint:null,hint:'No active story waypoint.'}
  if(area===current)return {waypoint:goal.target,hint:goal.target?'Head toward '+goal.target.label+'.':'Use the existing mission tracker in '+AREA_NAMES[area]+'.'}
  if(current!=='genesis')return {waypoint:areaExits[current],hint:'Use the exit to return to Genesis'+(area==='genesis'?'.':', then travel to '+AREA_NAMES[area]+'.')}
  return {waypoint:entrances[area as Exclude<WorldArea,'genesis'>],hint:'Enter '+AREA_NAMES[area]+' from Genesis.'}
}
export interface JourneyMilestone {label:string;description:string;achieved:boolean|null}
export function journeyRecords(player:Player,vault:JourneyVault,projects:readonly Composition[]|null,progress:JourneyProgress){
  const sounds=ownedSoundIds(player,vault)
  // Count only the local guest's valid projects that use owned sounds.
  const projectCount=projects===null||sounds===null?null:new Set(projects.filter(p=>p.ownerId===player.id&&ownsDraft(p.draft,sounds)).map(p=>p.id)).size
  const sets=player.clubPerformance.completedSets
  const best=player.clubPerformance.bestScore
  const bestLabel=sets>0&&best!==null?gradeForScore(best)+' · '+best+'/100':'Unrated'
  const milestones:JourneyMilestone[]=[
    {label:'First signal',description:'Restore the Frequency Core.',achieved:player.completedMissions.includes('first-frequency')},
    {label:'City explorer',description:'Discover all original Genesis landmarks.',achieved:progress.locations===progress.locationTotal},
    {label:'Sound collector',description:'Capture every original sound fragment.',achieved:progress.capturedCount===null?null:progress.capturedCount===progress.soundTotal},
    {label:'Studio artist',description:'Keep at least one valid saved composition.',achieved:projectCount===null?null:projectCount>0},
    {label:'Live performer',description:'Complete a rated DJ set.',achieved:sets>0},
    {label:'Headliner',description:'Complete Own the Night.',achieved:player.completedMissions.includes('own-the-night')},
    {label:'Relay restored',description:'Complete Beyond the Static.',achieved:player.completedMissions.includes('beyond-the-static')},
  ]
  return {projectCount,sets,bestLabel,milestones}
}
