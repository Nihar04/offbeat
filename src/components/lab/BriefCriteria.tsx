import { evaluateBrief } from '../../game/systems/creativeLab'
import type { CreativeBrief,Evaluation } from '../../game/systems/creativeLab'
type Analysis=Parameters<typeof evaluateBrief>[1]
export default function BriefCriteria({brief,analysis}:{brief:CreativeBrief;analysis:Analysis|null}){
  const result:Evaluation|null=analysis?evaluateBrief(brief,analysis):null
  return <div className="lab-criteria">
    <div className="lab-criteria-heading"><h3>Brief requirements</h3>{result&&<span className={'lab-badge'+(result.matches?' matched':'')}>{result.matches?'MATCH':'NOT YET'}</span>}</div>
    {result?.error&&<p className="lab-warning" role="status">{result.error}</p>}
    <ul>{brief.rules.map((r,i)=>{const c=result?.criteria[i];return <li key={r.metric+':'+i} className={c?.passed?'passed':''}>
      <span className="lab-check" aria-hidden="true">{c?.passed?'✓':'○'}</span>
      <div><strong>{r.label}</strong><small>{c?.observed!==null&&c?.observed!==undefined?'Current: '+String(Math.round(c.observed*100)/100):'Not evaluated'}</small></div>
      {c&&<span className="lab-criterion-status">{c.passed?'Pass':'Pending'}</span>}
    </li>})}</ul>
  </div>
}
