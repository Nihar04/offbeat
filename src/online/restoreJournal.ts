// No store imports: this module recovers an interrupted local restore before
// App imports any persisted Zustand store.
export const JOURNAL_KEY='offbeat-restore-journal-v1'
const playerKey='offbeat-player-v1',vaultKey='offbeat-soundvault-v1',recoveryKey='offbeat-pre-restore-v1'
type Store=Pick<Storage,'setItem'|'getItem'|'removeItem'>
type Entry=[string,string|null]
const permitted=(k:unknown):k is string=>typeof k==='string'&&([playerKey,vaultKey,recoveryKey].includes(k)||/^offbeat-studio-v1:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k))
function validEntries(v:unknown):v is Entry[]{
  return Array.isArray(v)&&v.length>=3&&v.length<=4&&v.every(e=>Array.isArray(e)&&e.length===2&&permitted(e[0])&&(e[1]===null||typeof e[1]==='string'))&&
    new Set(v.map(e=>e[0])).size===v.length&&v.some(e=>e[0]===playerKey)&&v.some(e=>e[0]===vaultKey)&&v.some(e=>e[0].startsWith('offbeat-studio-v1:'))
}
function setEntry(storage:Store,[key,value]:Entry){
  if(value===null)storage.removeItem(key)
  else storage.setItem(key,value)
  if(storage.getItem(key)!==value)throw Error('Local write could not be verified.')
}
export function recoverInterruptedRestore(storage:Store):boolean{
  const raw=storage.getItem(JOURNAL_KEY)
  if(raw===null)return false
  const data:unknown=JSON.parse(raw)
  if(!data||typeof data!=='object'||!('before' in data)||!validEntries(data.before))throw Error('Restore journal is unreadable. Do not clear your browser storage.')
  // Reverse order: restore player, vault, and project bytes; journal remains
  // until all rollback writes are verified.
  for(const entry of [...data.before].reverse())setEntry(storage,entry)
  storage.removeItem(JOURNAL_KEY)
  if(storage.getItem(JOURNAL_KEY)!==null)throw Error('Restore recovery could not be finalized.')
  return true
}
export function commitRestore(storage:Store,next:Entry[]){
  if(!validEntries(next)||next.some(e=>e[1]===null))throw Error('Invalid restore write set.')
  if(storage.getItem(JOURNAL_KEY)!==null)throw Error('A previous restore needs recovery. Reload before proceeding.')
  const before:Entry[]=next.map(([key])=>[key,storage.getItem(key)])
  const journal=JSON.stringify({before})
  // Failure before journal persistence leaves every destination untouched.
  storage.setItem(JOURNAL_KEY,journal)
  if(storage.getItem(JOURNAL_KEY)!==journal)throw Error('Could not prepare local recovery journal.')
  try{
    for(const entry of next)setEntry(storage,entry)
    storage.removeItem(JOURNAL_KEY)
    if(storage.getItem(JOURNAL_KEY)!==null)throw Error('Could not finish local restore.')
  }catch(error){
    try{recoverInterruptedRestore(storage)}catch{throw Error('Restore was interrupted and needs recovery. Reload OFFBEAT; do not clear browser storage.')}
    throw error
  }
}
export const bootRecoveryError=(()=>{
  if(typeof window==='undefined')return ''
  try{
    // If storage is disabled and there is no readable journal, preserve
    // existing guest UI behavior; actual checkpoint actions report errors.
    let pending:string|null
    try{pending=window.localStorage.getItem(JOURNAL_KEY)}catch{return ''}
    if(pending!==null)recoverInterruptedRestore(window.localStorage)
    return ''
  }catch{return 'A previous restore could not be recovered. Free browser storage or close other OFFBEAT tabs, then reload. Do not clear site data.'}
})()
