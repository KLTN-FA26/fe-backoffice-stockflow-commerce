"use client";

import { useCallback } from "react";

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
 * only, never shared — and cleared when sent. Switching modes or threads never mixes a note into a reply.
 */
export function useComposerDraft(conversationId: string) {
  const { config, updateConfig } = usePageConfig<ComposerDraft>(
    chatDraftKey(conversationId),
    EMPTY,
    merge,
  );
  const setDraft = useCallback(
    (mode: ComposerMode, text: string) => updateConfig((current) => ({ ...current, [mode]: text })),
    [updateConfig],
  );
  const clear = useCallback((mode: ComposerMode) => setDraft(mode, ""), [setDraft]);
  return { draft: config, setDraft, clear };
}
