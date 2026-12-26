// Time-domain RMS of the actual post-mute, post-compressor sample output.
// Reuse a buffer supplied by the caller; never allocate on each animation frame.
export function readStudioSignal(analyser: AnalyserNode | null, samples: Uint8Array<ArrayBuffer>) {
  if (!analyser) return 0
  analyser.getByteTimeDomainData(samples)
  let energy = 0
  for (let i=0;i<samples.length;i++) {
    const sample=(samples[i]-128)/128
    energy += sample*sample
  }
  return Math.min(1,Math.sqrt(energy/samples.length)*5)
}
