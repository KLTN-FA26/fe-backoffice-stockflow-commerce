"use client";

import { useState } from "react";

/**
 * True once something that was waiting for a decision when it was on screen no longer is: the page shows what comes next
 * only to someone who has just dealt with it, not on every document that was decided long ago. No plumbing through the
 * dialogs that take the decision. Give the component a `key` of the document, so another one starts afresh.
 */
export function useDecidedHere(waiting: boolean): boolean {
  const [waited, setWaited] = useState(waiting);
  // Adjusted while rendering (react.dev "adjusting state on prop change"): no effect, no extra paint.
  if (waiting && !waited) setWaited(true);
  return waited && !waiting;
}
