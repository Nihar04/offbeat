import { useSyncExternalStore } from 'react'
import { getRatingSnapshot, subscribeRating } from '../../game/systems/clubRatingSession'
import { gradeForScore, newClubPerformance, RATED_BARS, MIN_AUDIBLE_COVERAGE, RATING_REWARDS, scoreRating } from '../../game/systems/clubRating'
import { usePlayerStore } from '../../stores/playerStore'
import { newNightMission, nightMissionStage, NIGHT_REQUIRED_SCORE } from '../../game/systems/nightMission'
import '../../styles/club.css'

const pct=(n:number)=>Math.round(n*100)
export default function ClubRatingPanel({compact=false}:{compact?:boolean}){
  const rating=useSyncExternalStore(subscribeRating,getRatingSnapshot,getRatingSnapshot)
  const player=usePlayerStore(s=>s.player)
  const profile=player?.clubPerformance??newClubPerformance()
  const nightStage=nightMissionStage(player?.completedMissions??[],player?.nightMission??newNightMission(),profile)
  const best=profile.bestScore
  const bestGrade=best===null?null:gradeForScore(best)
  const recent=profile.recent[0]
  const progress=rating.progress
  const result=rating.result
  const points=scoreRating(result??progress.metrics)
  const paid=RATING_REWARDS[bestGrade??'D']
  const receipt=rating.receipt
  return <section className={`club-rating ${compact?'club-rating-compact':''}`} aria-label="Performance rating">
    <div className="club-rating-heading">
      <div><span>PERFORMANCE / PERSONAL BEST</span><h2>{best===null?'Unrated':`Grade ${bestGrade} · ${best}/100`}</h2></div>
      <strong>{profile.completedSets}<small> rated sets</small></strong>
    </div>
    {compact?<div className="club-rating-history">
      <span>Tier rewards: {paid.xp} XP / {paid.cr} CR</span>
      {recent&&<span>Latest: {recent.grade} · {recent.score}/100</span>}
    </div>:<>
      {rating.status==='idle'?<p>Start a rated set to play {RATED_BARS} full bars for a score. Practice has no rewards. Higher grade tiers unlock additional one-time XP and credits.</p>:<>
        <div className="club-rating-result">
          <div><span>{rating.status==='complete'?'FINAL GRADE':rating.status==='running'?'LIVE ESTIMATE':rating.status==='error'?'UNSAVED RESULT':'SET ABORTED'}</span>
            <strong>{rating.status==='aborted'?'—':`${points.grade} · ${points.score}/100`}</strong>
          </div>
          <div><span>FULL BARS</span><strong>{progress.bars}/{RATED_BARS}</strong></div>
        </div>
        <progress value={progress.bars} max={RATED_BARS} aria-label="Rated set completed bars"/>
        <div className="club-score-breakdown">
          <div><span>Continuity</span><b>{Math.round(points.continuity)}/65</b><span>{pct(progress.metrics.continuity)}% audible</span></div>
          <div><span>Crowd</span><b>{Math.round(points.engagement)}/25</b><span>Audience engagement</span></div>
          <div><span>Variety</span><b>{points.variety}/10</b><span>{progress.metrics.distinctMixes}/2 arrangements</span></div>
        </div>
        {(rating.status==='running'||result)&&!progress.qualifying&&<p>At least {pct(MIN_AUDIBLE_COVERAGE)}% audible continuity is required for C or above.</p>}
        {receipt&&<div className="club-rating-rewards"><strong>+{receipt.rewardXP} XP</strong><strong>+{receipt.rewardCR} CR</strong></div>}
        {rating.message&&<p className={rating.status==='error'?'club-error':undefined} role="status">{rating.message}</p>}
        {rating.status==='complete'&&<p>The set can continue as practice. Stop and start a new rated set to challenge your record.</p>}
      </>}
      {nightStage==='check-in'&&<p className="night-rating-hint">Mission 005 — Check in with the venue host. Any saved B-or-higher rated result counts.</p>}
      {nightStage==='perform'&&<p className="night-rating-hint">Mission 005 — Complete a rated set with at least {NIGHT_REQUIRED_SCORE}/100.</p>}
      {nightStage==='claim'&&<p className="night-rating-hint">Mission 005 — Qualified! Close the booth and return to venue check-in.</p>}
      {nightStage==='complete'&&<p className="night-rating-hint">Own the Night complete. Headliner status earned.</p>}
      <div className="club-rating-history"><span>Tier rewards earned: {paid.xp} XP / {paid.cr} CR</span>{recent&&<span>Latest: {recent.grade} · {recent.score}/100</span>}</div>
    </>}
  </section>
}
