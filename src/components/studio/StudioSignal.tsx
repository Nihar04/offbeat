import { useEffect, useRef } from 'react'
import { sampleEngine } from '../../audio/sampleEngine'
import { readStudioSignal } from '../../audio/studioSignal'

export default function StudioSignal({active=true}:{active?:boolean}) {
  const shell=useRef<HTMLDivElement>(null)
  const meter=useRef<HTMLMeterElement>(null)
  useEffect(()=>{
    if(!active)return
    let frame=0
    let level=0
    const samples=new Uint8Array(512)
    function draw(){
      const target=readStudioSignal(sampleEngine.getOutputAnalyser(),samples)
      level+=(target-level)*.18
      if(meter.current)meter.current.value=level
      shell.current?.style.setProperty('--fc-energy',String(level.toFixed(3)))
      frame=requestAnimationFrame(draw)
    }
    draw()
    return ()=>{cancelAnimationFrame(frame);if(meter.current)meter.current.value=0;shell.current?.style.setProperty('--fc-energy','0')}
  },[active])
  return <div className="fc-output-meter" ref={shell}>
    <span>OUTPUT LEVEL</span>
    <meter ref={meter} min={0} max={1} value={0} aria-label="Actual sample audio output level"/>
  </div>
}
