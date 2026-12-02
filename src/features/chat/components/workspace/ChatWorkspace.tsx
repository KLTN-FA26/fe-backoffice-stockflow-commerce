"use client";

import { useParams } from "next/navigation";

import { CHAT_PERMISSIONS } from "@/constants";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ListPane } from "./ListPane";

import type { ReactNode } from "react";

/**
 * The three-pane chat workspace (CHAT-HOP-DONG §4.1): list | thread | customer context, inside one framed surface.
 * `/admin/chat` and `/admin/chat/{id}` share it (route group layout), so the list pane persists while the thread
 * changes and deep links / bell links open with their thread selected. Below `lg` one pane at a time: the list when
 * nothing is selected, else the thread (with a way back). The context pane is the thread's own column (`ChatThread`).
 */
export function ChatWorkspace({ children }: { children: ReactNode }) {
  const params = useParams<{ id?: string }>();
  const selectedId = typeof params.id === "string" ? params.id : null;
  return (
    <PermissionBoundary permissions={[CHAT_PERMISSIONS.viewPage]}>
      <div className="surface-soft h-full min-h-0">
        <div className="border-border-default bg-bg-surface grid h-full min-h-[32rem] grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-(--card-radius) border shadow-(--card-shadow) lg:grid-cols-[20rem_minmax(0,1fr)]">
          <ListPane selectedId={selectedId} className={selectedId ? "hidden lg:flex" : "flex"} />
          <div className={selectedId ? "flex min-h-0 min-w-0" : "hidden min-h-0 min-w-0 lg:flex"}>
            {children}
          </div>
        </div>
      </div>
    </PermissionBoundary>
  );
}
