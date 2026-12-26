import { useMemo,useState } from 'react'
import { ArrowLeft,AudioLines } from 'lucide-react'
import { currentCheckpoint } from '../online/localCheckpoint'
import type { Checkpoint } from '../online/checkpoint'
import { BRIEF_TOTAL,CREATIVE_BRIEFS,briefMatches,labProgress,libraryEvidence } from '../game/systems/creativeLab'
import type { ProjectEvidence } from '../game/systems/creativeLab'
import BriefCriteria from '../components/lab/BriefCriteria'
import { useLabBrief } from '../components/lab/useLabBrief'
import '../styles/social.css'
import '../styles/creative-lab.css'
type Result={checkpoint:Checkpoint|null;error:string}
function read():Result{
  try{return {checkpoint:currentCheckpoint(),error:''}}
  catch(e){return {checkpoint:null,error:e instanceof Error?e.message:'Local save unavailable.'}}
}
function LabContent({checkpoint,error}:{checkpoint:Checkpoint|null;error:string}){
  const owner=checkpoint?.player.id??null,b=useLabBrief(owner)
  const [projectId,setProjectId]=useState('')
  const evidence=useMemo(()=>libraryEvidence(owner,owner,checkpoint?.captured??[],checkpoint?.projects??null),[checkpoint,owner])
  const complete=useMemo(()=>labProgress(evidence),[evidence])
  const matchMap=useMemo(()=>new Map(CREATIVE_BRIEFS.map(brief=>[brief.id,briefMatches(brief,evidence)])),[evidence])
  const matching=matchMap.get(b.selected.id)??null
  const project:ProjectEvidence|undefined=evidence?.find(e=>e.project.id===projectId)
  const choose=(id:string)=>{b.choose(id);setProjectId('')}
  return <>
    <section className="social-panel lab-hero">
      <div><span className="lab-kicker">DAILY BRIEF · {b.daily.date} UTC</span><h2>{b.daily.brief.title}</h2><p>{b.daily.brief.description}</p><button className="social-button social-primary" onClick={()=>choose(b.daily.brief.id)}>Inspect daily brief</button></div>
      <div className="lab-progress"><span>Saved library coverage</span><strong>{complete===null?'—':complete+'/'+BRIEF_TOTAL}</strong><progress max={BRIEF_TOTAL} value={complete??0} aria-label="Creative briefs matched"/><small>One match per brief; no extra rewards or rankings.</small></div>
    </section>
    {error?<section className="social-panel"><h2>Local progress unavailable</h2><p className="social-error" role="alert">{error}</p><p>Your existing save has not been changed. Save &amp; Exit and refresh the Lab.</p></section>:
       !checkpoint?<section className="social-panel"><h2>Start with a local guest</h2><p>Browse the briefs below. To evaluate a composition, capture sounds, save your own arrangement in the Frequency Console and Save &amp; Exit.</p></section>:null}
    <div className="lab-board">
      <section className="social-panel lab-detail">
        <div className="social-panel-title"><div><span className="lab-kicker">{b.selected.category}</span><h2>{b.selected.title}</h2></div><span className={'lab-badge'+(matching?.length?' matched':'')}>{matching===null?'Not evaluated':matching.length?'Saved match':'Open'}</span></div>
        <p>{b.selected.description}</p>
        {owner&&<button className="social-button social-primary" type="button" onClick={()=>b.choose(b.selected.id,true)}>Pin this brief for Studio</button>}
        {b.message&&<p className="social-success" role="status">{b.message}</p>}
        {evidence!==null&&<label className="lab-select"><span>Inspect a saved composition</span><select value={project?.project.id??''} onChange={e=>setProjectId(e.target.value)}><option value="">Choose a composition…</option>{evidence.map(e=><option key={e.project.id} value={e.project.id}>{e.project.name}</option>)}</select></label>}
        <BriefCriteria brief={b.selected} analysis={project?.analysis??null}/>
        {evidence!==null&&<>
          <div className="lab-criteria-heading"><h3>Matching saved compositions</h3><span className="lab-badge">{matching?.length??0}</span></div>
          {!matching?.length?<p>No saved matches yet. Go to The Crib, create your arrangement, then save it using the existing Composition Library.</p>:<div className="lab-match-list">{matching.map(e=><button type="button" className={'lab-match-item'+(projectId===e.project.id?' active':'')} key={e.project.id} onClick={()=>setProjectId(e.project.id)}><strong>{e.project.name}</strong><small>{e.analysis.metrics?.bpm} BPM · {e.analysis.metrics?.layers} audible layers</small></button>)}</div>}
        </>}
        <small className="social-subtle">Pinning selects the brief for the Frequency Console in this browser tab. It does not edit or publish a composition.</small>
      </section>
      <section className="social-panel lab-catalog"><div className="social-panel-title"><h2>Creative briefs</h2><span className="lab-badge">{BRIEF_TOTAL}</span></div>
        <div className="lab-catalog-grid">{CREATIVE_BRIEFS.map(brief=>{
          const matches=matchMap.get(brief.id)
          return <button type="button" aria-pressed={b.selected.id===brief.id} className={'lab-brief-card'+(b.selected.id===brief.id?' chosen':'')} key={brief.id} onClick={()=>choose(brief.id)}><div><span className="lab-kicker">{brief.category}</span><strong>{brief.title}</strong></div><span className={'lab-badge'+(matches?.length?' matched':'')}>{matches===null||matches===undefined?'—':matches.length?'✓ Match':'Open'}</span></button>
        })}</div>
      </section>
    </div>
    <section className="social-panel"><h2>How it works</h2><p>Pick a brief, use the existing Studio controls, and save a composition that meets its constraints. The Lab checks arrangement data only, not sound quality, authorship or skill. Deleting or editing a qualifying save can change the coverage count. Daily briefs rotate through the same catalog at midnight UTC; there are no streaks, time-limited rewards or duplicate-copy bonuses.</p></section>
  </>
}
export default function CreativeLabPage(){
  const [result,setResult]=useState<Result>(read)
  return <main className="social-page lab-page">
    <header className="social-nav"><a className="social-brand" href={window.location.pathname}><AudioLines size={26}/> OFFBEAT<span>.</span></a><div className="social-nav-actions"><a className="social-button" href={window.location.pathname+'?journey=1'}>My journey</a><a className="social-button" href={window.location.pathname}><ArrowLeft size={16}/> Back to game</a></div></header>
    <section className="social-shell"><header className="social-heading"><div><h1>Creative Lab<span>.</span></h1><p>Explore optional creative constraints, inspect your saved arrangements, and find your next Studio experiment.</p></div><button className="social-button" onClick={()=>setResult(read())}>Refresh local library</button></header>
      <LabContent key={result.checkpoint?.player.id??'no-guest'} checkpoint={result.checkpoint} error={result.error}/>
    </section><footer className="social-footer">OFFBEAT / 1.0.0-beta.1 <span>Your arrangements remain local unless you explicitly publish a release.</span></footer>
  </main>
}
