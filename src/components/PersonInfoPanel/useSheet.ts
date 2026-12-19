import { useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";

// How much of the window the sheet covers at its two resting heights.
export const SHEET_HALF = 0.46;
export const SHEET_FULL = 0.88;

const TAP_DISTANCE = 6;
const FLICK_SPEED = 0.5; // pixels per millisecond

export type SheetTarget = "full" | "half" | "closed";

// Where the sheet goes when let go: on with a flick, otherwise to the nearest
// height. `covered` is the part of the window it covers at that moment.
export function settleSheet(covered: number, speed: number, from: "full" | "half"): SheetTarget {
  if (speed > FLICK_SPEED) return from === "full" && covered > SHEET_HALF ? "half" : "closed";
  if (speed < -FLICK_SPEED) return "full";
  if (covered < SHEET_HALF / 2) return "closed";
  return covered > (SHEET_HALF + SHEET_FULL) / 2 ? "full" : "half";
}

// Moves a sheet that is SHEET_FULL high by dragging its header.
export function useSheet(sheetRef: RefObject<HTMLElement>, onClose: () => void) {
  const [isFull, setIsFull] = useState(false);
  const drag = useRef<{ startY: number; lastY: number; lastTime: number; speed: number } | null>(null);
  const wasDragged = useRef(false);
  const restingOffset = isFull ? 0 : (SHEET_FULL - SHEET_HALF) * window.innerHeight;

  function release(event: PointerEvent<HTMLElement>, isCancelled: boolean) {
    const ended = drag.current;
    drag.current = null;
    const sheet = sheetRef.current;
    if (!ended || !sheet) return;
    sheet.style.transition = "";
    sheet.style.translate = "";
    const distance = event.clientY - ended.startY;
    if (isCancelled || Math.abs(distance) < TAP_DISTANCE) return;
    // Holding still before letting go is no flick.
    const speed = event.timeStamp - ended.lastTime > 80 ? 0 : ended.speed;
    const covered = SHEET_FULL - (restingOffset + distance) / window.innerHeight;
    const target = settleSheet(covered, speed, isFull ? "full" : "half");
    if (target === "closed") onClose();
    else setIsFull(target === "full");
  }

  const dragHandlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      wasDragged.current = false;
      if ((event.target as Element).closest("button:not([data-grabber])")) return;
      // A fast movement leaves the header before the first move event.
      (event.target as Element).setPointerCapture(event.pointerId);
      drag.current = { startY: event.clientY, lastY: event.clientY, lastTime: event.timeStamp, speed: 0 };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = drag.current;
      const sheet = sheetRef.current;
      if (!current || !sheet) return;
      const distance = event.clientY - current.startY;
      if (Math.abs(distance) >= TAP_DISTANCE) wasDragged.current = true;
      const elapsed = event.timeStamp - current.lastTime;
      if (elapsed > 0) current.speed = (event.clientY - current.lastY) / elapsed;
      current.lastY = event.clientY;
      current.lastTime = event.timeStamp;
      sheet.style.transition = "none";
      sheet.style.translate = `0 ${Math.max(0, restingOffset + distance)}px`;
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => release(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
    // Letting go of the mouse after dragging also counts as a click on the
    // grabber. The keyboard's clicks have no detail.
    onClickCapture(event: MouseEvent) {
      if (!wasDragged.current || event.detail === 0) return;
      wasDragged.current = false;
      event.stopPropagation();
    },
  };

  return { isFull, toggleFull: () => setIsFull((full) => !full), dragHandlers };
}
