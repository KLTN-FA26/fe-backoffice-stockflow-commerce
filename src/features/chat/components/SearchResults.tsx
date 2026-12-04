"use client";

import Link from "next/link";
import { Lock, SearchX } from "lucide-react";

import { ADMIN_ROUTES, CHAT_STATUS_LABELS } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { formatDateTime } from "@/lib/format/date";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../mutations";
import { useMessageSearch } from "../queries";
import { isInternalNote } from "../selectors";
import { customerInitials, shortCustomerName } from "../selectors-workspace";

import { ChatAvatar } from "./ChatAvatar";

/**
 * Search results inside the list pane (S21): one row per message (internal notes marked with a lock and the word),
 * opening its conversation.
 */
export function SearchResults({
  q,
  page,
  onPage,
  onClear,
}: {
  q: string;
  page: number;
  onPage: (page: number) => void;
  onClear: () => void;
}) {
  const query = useMessageSearch(q, Math.max(0, page - 1), true);

  if (query.isPending)
    return (
      <div className="space-y-3 px-4 py-3" aria-hidden>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  if (query.isError)
    return (
      <div role="alert" className="space-y-2 px-4 py-6 text-center text-[0.8125rem]">
        <p className="text-ink-primary">{chatErrorMessage(query.error)}</p>
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {CHAT_LIST_LABELS.retry}
        </Button>
      </div>
    );
  if (query.data.items.length === 0)
    return (
      <EmptyState
        className="rounded-none border-0 bg-transparent px-4 whitespace-normal"
        icon={<SearchX className="size-7" />}
        title={CHAT_LIST_LABELS.searchEmptyTitle}
        description={CHAT_LIST_LABELS.searchEmpty(q)}
        action={
          <Button size="sm" variant="outline" onClick={onClear}>
            {CHAT_LIST_LABELS.clearSearch}
          </Button>
        }
      />
    );

  return (
    <>
      <ul aria-label={CHAT_LIST_LABELS.searchResults} className="space-y-0.5 px-2 pb-2">
        {query.data.items.map((hit) => (
          <li key={hit.message.id}>
            <Link
              href={ADMIN_ROUTES.chat.detail(hit.conversationId)}
              className="hover:bg-bg-subtle focus-visible:ring-border-strong grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 rounded-[var(--r-md)] px-2.5 py-3 focus-visible:ring-2 focus-visible:outline-none"
            >
              <ChatAvatar initials={customerInitials(hit.customerName)} />
              <div className="min-w-0 text-[0.8125rem]">
                <div className="flex items-baseline justify-between gap-2">
                  {/* Like the list's rows: the short name, two lines rather than cut */}
                  <span
                    className="text-ink-primary line-clamp-2 text-sm leading-snug font-medium [overflow-wrap:anywhere]"
                    title={hit.customerName ?? undefined}
                  >
                    {hit.customerName
                      ? shortCustomerName(hit.customerName)
                      : (hit.subject ?? CHAT_LIST_LABELS.conversation)}
                  </span>
                  <span className="text-ink-tertiary shrink-0 text-xs tabular-nums">
                    {formatDateTime(hit.message.sentAt).slice(0, 5)}
                  </span>
                </div>
                <p className="text-ink-secondary mt-0.5 line-clamp-2">
                  {isInternalNote(hit.message) && (
                    <span className="text-warning-ink mr-1 inline-flex items-center gap-0.5 text-xs font-medium">
                      <Lock aria-hidden className="size-3" /> {CHAT_LIST_LABELS.noteTag}
                    </span>
                  )}
                  {hit.message.senderName && `${hit.message.senderName}: `}
                  {hit.message.body ?? "—"}
                </p>
                <p className="text-ink-tertiary mt-0.5 text-xs">
                  {CHAT_STATUS_LABELS[hit.conversationStatus]}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {(query.data.hasPrevious || query.data.hasNext) && (
        <div className="flex justify-between gap-2 px-4 pb-3">
          <Button
            size="sm"
            variant="outline"
            disabled={!query.data.hasPrevious}
            onClick={() => onPage(page - 1)}
          >
            {CHAT_LIST_LABELS.previous}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!query.data.hasNext}
            onClick={() => onPage(page + 1)}
          >
            {CHAT_LIST_LABELS.next}
          </Button>
        </div>
      )}
    </>
  );
}
