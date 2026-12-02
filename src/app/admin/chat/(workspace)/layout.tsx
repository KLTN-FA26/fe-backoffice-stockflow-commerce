import { Suspense } from "react";

import { ChatWorkspace } from "@/features/chat";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

import type { ReactNode } from "react";

/** CHAT-HOP-DONG §4.1: `/admin/chat` and `/admin/chat/{id}` share the three-pane workspace (the list persists). */
export default function ChatWorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ChatWorkspace>{children}</ChatWorkspace>
    </Suspense>
  );
}
