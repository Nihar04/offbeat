import { useEffect,useState } from 'react'
import { dailyBrief,getBrief,pinBrief,readPinnedBrief } from '../../game/systems/creativeLab'
export function useDailyBrief(){
  const [daily,setDaily]=useState(()=>dailyBrief())
  useEffect(()=>{
    function refresh(){setDaily(old=>{const next=dailyBrief();return next.date===old.date?old:next})}
    const timer=window.setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[])
  return daily
}
// A child is keyed by guest identity. Even if ownership changes, the state
// is never borrowed from another guest.
export function useLabBrief(ownerId:string|null){
  const daily=useDailyBrief()
  const [selection,setSelection]=useState<{owner:string|null;id:string|null}>(()=>({owner:ownerId,id:readPin(ownerId)}))
  const [message,setMessage]=useState('')
  const selected=getBrief(selection.owner===ownerId?selection.id:readPin(ownerId))??daily.brief
  function choose(id:string,shouldPin=false){
    if(!getBrief(id))return
    setSelection({owner:ownerId,id})
    setMessage('')
    if(shouldPin){
      let saved=false
      try{saved=pinBrief(window.sessionStorage,ownerId,id)}catch{/* session storage can be disabled */}
      setMessage(saved?'Brief pinned for this browser tab.':'Brief selected here; tab pinning is unavailable.')
    }
  }
  return {daily,selected,choose,message}
}
function readPin(ownerId:string|null){
  try{return readPinnedBrief(window.sessionStorage,ownerId)}catch{return null}
}
