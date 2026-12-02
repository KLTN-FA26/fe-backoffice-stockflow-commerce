"use client";

import { useEffect, useState } from "react";

import { STORAGE_KEYS } from "@/constants";
import { usePageConfig } from "@/hooks/use-page-config";

import type { ComposerMode } from "./ComposerTabs";

export type ComposerDraft = Record<ComposerMode, string>;

const EMPTY: ComposerDraft = { reply: "", note: "" };

const merge = (stored: Partial<ComposerDraft>, fallback: ComposerDraft): ComposerDraft => ({
  reply: typeof stored.reply === "string" ? stored.reply : fallback.reply,
  note: typeof stored.note === "string" ? stored.note : fallback.note,
});

/** The draft key of a conversation (D12.4): `stockflow:admin:chat:draft:<conversationId>`. */
export const chatDraftKey = (conversationId: string) =>
  `${STORAGE_KEYS.chatDraft}:${conversationId}`;

/**
 * D12.4: drafts kept per conversation AND per mode (reply / note) through `usePageConfig` — personal, on this machine
 * only, never shared — and cleared when sent. The field types into local state (so an insert made while rendering, the
 * assistant's "Đưa vào ô nhập", is safe); the stored draft is adopted once it is read after mount, and every change is
 * written back after the render.
 */
export function useComposerDraft(conversationId: string) {
  const { config, setConfig } = usePageConfig<ComposerDraft>(
    chatDraftKey(conversationId),
    EMPTY,
    merge,
  );
  const [draft, setLocal] = useState<ComposerDraft>(EMPTY);
  const [touched, setTouched] = useState(false);
  // The stored draft arrives after mount (`initializeWithValue: false`): adopt it unless the user typed first
  if (!touched && (config.reply !== draft.reply || config.note !== draft.note)) setLocal(config);
  useEffect(() => {
    if (touched) setConfig(draft);
  }, [draft, touched, setConfig]);
  const setDraft = (mode: ComposerMode, text: string) => {
    setTouched(true);
    setLocal((current) => ({ ...current, [mode]: text }));
  };
  /** The reply's text appended to the note, the reply emptied (one step, so nothing is lost or sent). */
  const moveReplyToNote = () => {
    setTouched(true);
    setLocal((current) => ({
      reply: "",
      note: [current.note, current.reply].filter(Boolean).join("\n"),
    }));
  };
  return { draft, setDraft, clear: (mode: ComposerMode) => setDraft(mode, ""), moveReplyToNote };
}
