import { lazy, Suspense, useState } from 'react'
import { Cloud } from 'lucide-react'
import '../../styles/online.css'
const CheckpointDialog=lazy(()=>import('./CheckpointDialog'))
export default function OnlineMenu(){
  const [open,setOpen]=useState(false)
  return <><button type="button" className="identity-secondary online-entry" onClick={()=>setOpen(true)}><Cloud size={17}/> ACCOUNT &amp; CHECKPOINTS</button>{open&&<Suspense fallback={<p role="status">Loading account tools… <button type="button" onClick={()=>setOpen(false)}>Cancel</button></p>}><CheckpointDialog onClose={()=>setOpen(false)}/></Suspense>}</>
}
