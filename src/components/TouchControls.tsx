import { useEffect } from "react";

import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";

import { touchMovement, resetTouchMovement, worldControlsBlocked, worldInput } from "../game/systems/worldEvents";

import type { Direction } from "../game/systems/worldEvents";

const directions = [
  { direction: "up", Icon: ArrowUp },
  { direction: "left", Icon: ArrowLeft },
  { direction: "down", Icon: ArrowDown },
  { direction: "right", Icon: ArrowRight },
] as const;

export default function TouchControls() {
  useEffect(() => {
    window.addEventListener("blur", resetTouchMovement);

    return () => {
      window.removeEventListener("blur", resetTouchMovement);

      resetTouchMovement();
    };
  }, []);

  function release(direction: Direction) {
    touchMovement[direction] = false;
  }

  return (
    <div className="touch-controls" role="group" aria-label="On-screen movement">
      {directions.map(({ direction, Icon }) => (
        <button
          key={direction}
          className={`touch-key touch-${direction}`}
          aria-label={`Move ${direction}`}
          onPointerDown={(event) => {
            event.preventDefault();
            if(worldControlsBlocked(worldInput.area))return;
            try {event.currentTarget.setPointerCapture(event.pointerId);}catch{return;}

            touchMovement[direction] = true;
          }}
          onKeyDown={event=>{
            if(event.key===" "||event.key==="Enter"){
              event.preventDefault();
              if(!worldControlsBlocked(worldInput.area))touchMovement[direction]=true;
            }
          }}
          onKeyUp={event=>{
            if(event.key===" "||event.key==="Enter"){event.preventDefault();release(direction);}
          }}
          onBlur={()=>release(direction)}
          onPointerUp={() => release(direction)}
          onPointerCancel={() => release(direction)}
          onLostPointerCapture={() => release(direction)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <Icon size={22} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
