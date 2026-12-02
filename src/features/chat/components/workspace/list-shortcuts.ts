"use client";

import { useChatShortcuts } from "../use-chat-shortcuts";

/** Marks the list's search box so `/` can focus it (D12.4) without passing refs through the shared `SearchBar`. */
export const CHAT_SEARCH_SLOT = "data-chat-search";

export function focusListSearch(): void {
  document.querySelector<HTMLInputElement>(`[${CHAT_SEARCH_SLOT}] input`)?.focus();
}

/** `/` focuses the list search from anywhere in the workspace (not while typing). */
export function useListShortcut(): void {
  useChatShortcuts({ search: focusListSearch });
}
