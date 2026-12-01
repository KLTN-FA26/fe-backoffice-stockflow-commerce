"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { formatDateTime } from "@/lib/format/date";

import { EmptyState } from "@/components/shared/EmptyState";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { useConversations } from "../../queries";
import { assistantErrorMessage } from "../../selectors";

const L = ASSISTANT_CHAT_LABELS;

/** Hội thoại của người dùng, mới nhất trước, phân trang theo BE (`page` từ 0, hiện từ 1). Không hiện UUID. */
export function ConversationList({
  enabled,
  onSelect,
}: {
  enabled: boolean;
  onSelect: (conversationId: string) => void;
}) {
  const [page, setPage] = useState(0);
  const query = useConversations(page, enabled);

  if (query.isPending) {
    return (
      <div role="status" aria-busy="true" aria-label={L.conversations} className="space-y-1.5">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Notice tone="danger" live>
        {assistantErrorMessage(query.error)}{" "}
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => void query.refetch()}
        >
          {L.retry}
        </Button>
      </Notice>
    );
  }
  const data = query.data;
  if (data.items.length === 0 && page === 0) {
    return (
      <EmptyState
        className="py-6"
        icon={<MessageSquare className="size-6" aria-hidden="true" />}
        title={L.noConversations}
        description={L.noConversationsHint}
      />
    );
  }
  return (
    <div className="space-y-2">
      <ul
        aria-label={L.conversations}
        className="border-border-default divide-y divide-(--table-line) rounded-(--r-md) border"
      >
        {data.items.map((conversation) => (
          <li key={conversation.id}>
            <button
              type="button"
              onClick={() => onSelect(conversation.id)}
              className="hover:bg-bg-muted focus-visible:ring-border-strong flex w-full items-center justify-between gap-3 px-3 py-2 text-left focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="text-ink-primary min-w-0 truncate text-[0.8125rem]">
                {conversation.title || L.untitled}
              </span>
              <span className="text-ink-secondary shrink-0 text-[0.6875rem] tabular-nums">
                {L.messageCount(conversation.messageCount)} ·{" "}
                {formatDateTime(conversation.lastActivityAt ?? conversation.createdAt)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {data.totalPages > 1 && (
        <div className="flex items-center justify-end gap-1 text-[0.75rem]">
          <span className="text-ink-secondary mr-1 tabular-nums">
            {L.pageOf(data.page + 1, data.totalPages)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={L.prevPage}
            disabled={!data.hasPrevious}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={L.nextPage}
            disabled={!data.hasNext}
            onClick={() => setPage((p) => p + 1)}
          >
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
