"use client";

import { useEffect, useRef } from "react";

/**
 * Keyboard shortcuts of the chat workspace (CHAT-HOP-DONG D12.4, mockup): R reply mode, N note mode, / search the
 * list — only while focus is NOT in a text field, a menu or a dialog, so they never steal typing; Ctrl/⌘+Enter sends
 * and Esc leaves the composer (both handled by the composer's own field).
 */
export type ChatShortcut = "reply" | "note" | "search" | "send" | "escape";

const TYPING_ROLES = [
  "textbox",
  "combobox",
  "searchbox",
  "menu",
  "menuitem",
  "listbox",
  "option",
  "dialog",
];

/** Whether a key there is the user typing (or working a widget) rather than a command. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  const role = target.getAttribute("role");
  if (role && TYPING_ROLES.includes(role)) return true;
  return !!target.closest("[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']");
}

/** The shortcut a key press means, or `null`. Pure: unit-tested. */
export function shortcutOf(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "target">,
): ChatShortcut | null {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) return "send";
  if (event.key === "Escape") return "escape";
  if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return null;
  if (event.key === "r" || event.key === "R") return "reply";
  if (event.key === "n" || event.key === "N") return "note";
  if (event.key === "/") return "search";
  return null;
}

/** Listens on the document for R / N / `/` (the field-level ones are the composer's). */
export function useChatShortcuts(
  handlers: Partial<Record<"reply" | "note" | "search", () => void>>,
) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const shortcut = shortcutOf(event);
      if (shortcut !== "reply" && shortcut !== "note" && shortcut !== "search") return;
      const handler = latest.current[shortcut];
      if (!handler) return;
      event.preventDefault();
      handler();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
