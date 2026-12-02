"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";

import { CHAT_PERMISSIONS } from "@/constants";
import { CHAT_ROOMY_SHELL_MIN_WIDTH } from "@/constants/numbers";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useAppStore } from "@/lib/store/use-app-store";

import { ListPane } from "./ListPane";

import type { ReactNode } from "react";

/**
 * The three-pane chat workspace (CHAT-HOP-DONG §4.1): list | thread | customer context, inside one framed surface.
 * `/admin/chat` and `/admin/chat/{id}` share it (route group layout), so the list pane persists while the thread
 * changes and deep links / bell links open with their thread selected. Below `lg` one pane at a time: the list when
 * nothing is selected, else the thread (with a way back) — decided on the workspace's own width (container query), so a
 * narrow window always shows a pane. The context pane is the thread's own column (`ChatThread`).
 */
export function ChatWorkspace({ children }: { children: ReactNode }) {
  const params = useParams<{ id?: string }>();
  const selectedId = typeof params.id === "string" ? params.id : null;
  useRoomyShell();
  return (
    <PermissionBoundary permissions={[CHAT_PERMISSIONS.viewPage]}>
      {/* A full-height app view: bleeds over the shell's padding, each pane scrolls on its own */}
      <div className="surface-soft @container/ws -m-4 h-[calc(100%+2rem)] min-h-0 print:m-0">
        <div className="bg-bg-surface grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden @3xl/ws:grid-cols-[18.75rem_minmax(0,1fr)] @6xl/ws:grid-cols-[20rem_minmax(0,1fr)]">
          <ListPane
            selectedId={selectedId}
            className={selectedId ? "hidden @3xl/ws:flex" : "flex"}
          />
          <div
            className={selectedId ? "flex min-h-0 min-w-0" : "hidden min-h-0 min-w-0 @3xl/ws:flex"}
          >
            {children}
          </div>
        </div>
      </div>
    </PermissionBoundary>
  );
}

/**
 * On the chat page the app's left nav folds away below a wide screen (the shell's own "focus mode"; the shell collapses
 * offcanvas, it has no icon rail — Ctrl/⌘+B or the top-bar button brings it back), so the panes get the room. Leaving
 * the page restores the focus mode the user had before.
 */
function useRoomyShell() {
  const setFocusMode = useAppStore((state) => state.setFocusMode);
  useEffect(() => {
    const before = useAppStore.getState().focusMode;
    if (window.innerWidth < CHAT_ROOMY_SHELL_MIN_WIDTH) setFocusMode(true);
    return () => setFocusMode(before);
  }, [setFocusMode]);
}
