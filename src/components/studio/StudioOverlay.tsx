import { useEffect, useRef } from 'react'
import StudioConsole from './StudioConsole'

interface Props {
  open: boolean
  onClose: () => void
  muted: boolean
  onToggleMute: () => void
}

// The mounted console retains the current draft during this world session.
export default function StudioOverlay({ open, onClose, muted, onToggleMute }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    return () => { if (dialog.open) dialog.close() }
  }, [open])
  return <dialog ref={dialogRef} className="crib-studio-dialog" aria-label="Frequency Console" onCancel={event => { event.preventDefault(); onClose() }}>
    <StudioConsole active={open} onClose={onClose} worldMuted={muted} onToggleWorldMute={onToggleMute}/>
  </dialog>
}
