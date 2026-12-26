import WavExportPanel from '../identity/WavExportPanel'
import type { Composition } from '../../stores/studioProjects'
import { MAX_PROJECT_NAME, MAX_PROJECTS } from '../../stores/studioProjects'

interface Props {
  ownerId: string | null
  active: boolean
  playing: boolean
  name: string
  onName: (name: string) => void
  projects: Composition[]
  selectedId: string | null
  canSave: boolean
  ownerReady: boolean
  status: string
  error: string
  onSave: (update: boolean) => void
  onNew: () => void
  onLoad: (project: Composition) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

export default function CompositionLibrary({ownerId,active,playing,name,onName,projects,selectedId,canSave,ownerReady,status,error,onSave,onNew,onLoad,onDuplicate,onDelete}: Props) {
  return <section className="fc-panel fc-library">
    <div className="fc-heading"><h2>COMPOSITIONS</h2><small>{projects.length}/{MAX_PROJECTS} saved</small></div>
    <label className="fc-field">
      <span>Composition name</span>
      <input value={name} maxLength={MAX_PROJECT_NAME} placeholder="Genesis After Dark" onChange={e=>onName(e.target.value)} disabled={!ownerReady} />
    </label>
    <div className="fc-actions fc-project-actions">
      <button className="fc-primary" disabled={!canSave || !name.trim()} onClick={()=>onSave(false)}>SAVE NEW</button>
      <button disabled={!selectedId || !canSave || !name.trim()} onClick={()=>onSave(true)}>UPDATE SAVED</button>
      <button onClick={onNew}>NEW BLANK</button>
    </div>
    {!ownerReady && <p>Enter Genesis with your guest identity to save compositions.</p>}
    <p className="fc-status" role="status">{status}</p>
    {error && <p className="fc-error" role="alert">{error}</p>}
    {projects.length === 0 && <p>No saved compositions yet.</p>}
    <div className="fc-project-list">
      {projects.map(project=><article className={'fc-project'+(selectedId===project.id?' selected':'')} key={project.id}>
        <div className="fc-project-info">
          <b>{project.name}</b>
          <small>{project.draft.bpm} BPM · {project.draft.tracks.filter(t=>t.steps.some(Boolean)).length} active tracks · {new Date(project.updatedAt).toLocaleDateString()}</small>
        </div>
        <div className="fc-actions">
          <button aria-label={'Load '+project.name} onClick={()=>onLoad(project)}>LOAD</button>
          <button aria-label={'Duplicate '+project.name} onClick={()=>onDuplicate(project.id)}>DUPLICATE</button>
          <button aria-label={'Delete '+project.name} onClick={()=>onDelete(project.id)}>DELETE</button>
        </div>
      </article>)}
    </div>
    {active && ownerReady && ownerId && <WavExportPanel key={ownerId} ownerId={ownerId} projects={projects} playing={playing}/>}
  </section>
}
