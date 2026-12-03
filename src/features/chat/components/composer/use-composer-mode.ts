"use client";

import { useState } from "react";

import { useChatShortcuts } from "../use-chat-shortcuts";

import type { RefObject } from "react";
import type { ComposerMode } from "./ComposerTabs";

/**
 * Which tab the composer writes in. Lost the right to reply meanwhile (another agent took it) → note mode, never a
 * reply by mistake. R / N switch and focus the field; BO-UX-43: a reply that @mentions someone was meant as a note —
 * `moveToNote` carries the text there, never left to be sent.
 */
export function useComposerMode({
  canReply,
  canNote,
  area,
  moveReplyToNote,
}: {
  canReply: boolean;
  canNote: boolean;
  area: RefObject<HTMLTextAreaElement | null>;
  moveReplyToNote: () => void;
}) {
  const [chosen, setMode] = useState<ComposerMode>(canReply ? "reply" : "note");
  const mode: ComposerMode = chosen === "reply" && !canReply ? "note" : chosen;
  const focusIn = (next: ComposerMode) => {
    if ((next === "reply" && !canReply) || (next === "note" && !canNote)) return;
    setMode(next);
    requestAnimationFrame(() => area.current?.focus());
  };
  const moveToNote = () => {
    moveReplyToNote();
    focusIn("note");
  };
  useChatShortcuts({ reply: () => focusIn("reply"), note: () => focusIn("note") });
  return { mode, setMode, focusIn, moveToNote };
}
