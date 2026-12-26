import { useEffect, useRef, useState } from "react";
import { Radio, ArrowRight, X } from "lucide-react";

import type { Citizen } from "../game/entities/citizens";

import { worldInput, resetTouchMovement } from "../game/systems/worldEvents";

interface DialogueProps {
  citizen: Citizen;
  onComplete: () => void;
  onClose: () => void;
}

export default function CitizenDialogue({
  citizen,
  onComplete,
  onClose,
}: DialogueProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);

  const finished = step >= citizen.dialogue.length;

  useEffect(() => {
    worldInput.dialogueOpen = true;
    resetTouchMovement();
    const node=dialog.current;
    if(node&&!node.open)node.showModal();

    return () => {
      if(node?.open)node.close();
      worldInput.dialogueOpen = false;
    };
  }, []);

  return (
    <dialog ref={dialog}
        className="citizen-dialogue native-citizen-dialog"
        onCancel={event=>{event.preventDefault();onClose();}}
        aria-label={`Conversation with ${citizen.name}`}
        style={{ borderColor: citizen.color }}
      >
        <div className="dialogue-top">
          <span>
            <Radio size={14} />
            INCOMING TRANSMISSION
          </span>

          <button
            className="exit-button"
            onClick={onClose}
            aria-label="Close conversation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="citizen-identity">
          <div
            className="citizen-avatar"
            style={{
              color: citizen.color,
              borderColor: citizen.color,
            }}
          >
            {citizen.name.slice(0, 1)}
          </div>

          <div>
            <h2 style={{ color: citizen.color }}>{citizen.name}</h2>

            <span>{citizen.role}</span>
          </div>
        </div>

        <div className="dialogue-content" aria-live="polite">
          {finished ? (
            <>
              <span className="knowledge-label">KNOWLEDGE UNLOCKED</span>

              <p>{citizen.knowledge}</p>
            </>
          ) : (
            <p>{citizen.dialogue[step]}</p>
          )}
        </div>

        <div className="dialogue-bottom">
          <span>
            {Math.min(step + 1, citizen.dialogue.length + 1)}
            {" / "}
            {citizen.dialogue.length + 1}
          </span>

          <button
            autoFocus
            className="dialogue-next"
            onClick={() => {
              if (finished) {
                onComplete();
              } else {
                setStep((current) => current + 1);
              }
            }}
          >
            {finished ? "END TRANSMISSION" : "CONTINUE"}

            <ArrowRight size={16} />
          </button>
        </div>
    </dialog>
  );
}
