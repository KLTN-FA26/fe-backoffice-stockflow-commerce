"use client";

import { shortcutOf } from "../use-chat-shortcuts";

import type { KeyboardEvent, RefObject } from "react";
import type { useMentionComposer } from "../use-mention-composer";

/**
 * The composer field's own keys (D12.4): the @mention picker first (↑/↓/Enter/Esc while open), then Ctrl/⌘+Enter
 * sends and Esc leaves the field. `insertAt` is the @ tool: "@" at the caret, the picker opens.
 */
export function useComposerKeys({
  area,
  text,
  setText,
  mention,
  submit,
}: {
  area: RefObject<HTMLTextAreaElement | null>;
  text: string;
  setText: (value: string) => void;
  mention: ReturnType<typeof useMentionComposer>;
  submit: () => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    mention.textareaProps.onKeyDown(event);
    if (event.defaultPrevented) return;
    const shortcut = shortcutOf(event.nativeEvent);
    if (shortcut === "send") {
      event.preventDefault();
      submit();
    } else if (shortcut === "escape") {
      event.preventDefault();
      area.current?.blur();
    }
  };
  const insertAt = () => {
    const el = area.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret);
    const inserted = before && !/\s$/.test(before) ? " @" : "@";
    const next = before + inserted + text.slice(caret);
    setText(next);
    mention.track(next, caret + inserted.length);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret + inserted.length, caret + inserted.length);
    });
  };

  return { onKeyDown, insertAt };
}
