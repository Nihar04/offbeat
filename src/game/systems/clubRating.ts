// Local single-player performance rules. Rewards are derived here, never
// accepted as arbitrary XP/CR supplied by the booth.
export const RATED_BARS=12
export const MIN_AUDIBLE_COVERAGE=.65
export const MIX_SECONDS=1.5
export type ClubGrade='D'|'C'|'B'|'A'|'S'
export interface RatingMetrics {
  continuity:number
  engagement:number
  distinctMixes:number
}
export interface RatingResult extends RatingMetrics {
  id:string
  bars:number
  duration:number
}
export interface ScoreBreakdown {
  continuity:number
  engagement:number
  variety:number
  score:number
  grade:ClubGrade
}
export interface PerformanceRecord extends RatingResult,ScoreBreakdownRecord {
  score:number
  grade:ClubGrade
  rewardXP:number
  rewardCR:number
  finishedAt:string
}
interface ScoreBreakdownRecord {
  pointsContinuity:number
  pointsEngagement:number
  pointsVariety:number
}
export interface ClubPerformanceProfile {
  bestScore:number|null
  completedSets:number
  recent:PerformanceRecord[]
}
export const RATING_REWARDS:Record<ClubGrade,{xp:number;cr:number}>={
  D:{xp:0,cr:0},C:{xp:40,cr:25},B:{xp:80,cr:50},A:{xp:120,cr:80},S:{xp:160,cr:120},
}
export const MAX_RECENT_PERFORMANCES=20
const clamp=(v:number,min=0,max=1)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):min

export function gradeForScore(score:number):ClubGrade {
  return score>=95?'S':score>=80?'A':score>=70?'B':score>=60?'C':'D'
}
export function scoreRating(metrics:RatingMetrics):ScoreBreakdown{
  const coverage=clamp(metrics.continuity)
  const continuity=coverage*65
  const engagement=clamp(metrics.engagement)*25
  const variety=metrics.distinctMixes>=2?10:0
  // A nearly silent set cannot earn a passing grade through residual
  // audience excitement or a short pulse on each deck.
  const total=Math.round(continuity+engagement+variety)
  const score=coverage<MIN_AUDIBLE_COVERAGE?Math.min(59,total):Math.min(100,total)
  return {continuity,engagement,variety,score,grade:gradeForScore(score)}
}
export function newClubPerformance():ClubPerformanceProfile{
  return {bestScore:null,completedSets:0,recent:[]}
}
export function validRatingResult(result:RatingResult){
  return !!result&&typeof result.id==='string'&&result.id.length>0&&result.id.length<=100&&
    result.bars===RATED_BARS&&Number.isFinite(result.duration)&&result.duration>=11&&result.duration<=63&&
    Number.isFinite(result.continuity)&&result.continuity>=0&&result.continuity<=1&&
    Number.isFinite(result.engagement)&&result.engagement>=0&&result.engagement<=1&&result.engagement<=result.continuity+.001&&
    Number.isInteger(result.distinctMixes)&&result.distinctMixes>=0&&result.distinctMixes<=2
}
export function applyPerformanceResult(profile:ClubPerformanceProfile,result:RatingResult,finishedAt:string){
  if(!validRatingResult(result)||profile.recent.some(item=>item.id===result.id))return null
  const scored=scoreRating(result)
  const oldTier=RATING_REWARDS[gradeForScore(profile.bestScore??0)]
  const newTier=RATING_REWARDS[scored.grade]
  const receipt:PerformanceRecord={...result,finishedAt,score:scored.score,grade:scored.grade,
    pointsContinuity:scored.continuity,pointsEngagement:scored.engagement,pointsVariety:scored.variety,
    rewardXP:Math.max(0,newTier.xp-oldTier.xp),rewardCR:Math.max(0,newTier.cr-oldTier.cr)}
  const next:ClubPerformanceProfile={bestScore:Math.max(profile.bestScore??0,scored.score),
    completedSets:profile.completedSets+1,recent:[receipt,...profile.recent].slice(0,MAX_RECENT_PERFORMANCES)}
  return {next,receipt}
}
