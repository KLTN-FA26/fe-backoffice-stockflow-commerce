"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessagesSquare, SearchX } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { salesOwnerLine } from "@/lib/references/sales-owner-access";
import { useSalesOwners } from "@/lib/references/sales-owner-queries";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useCustomerConversations, useInbox } from "../../queries";
import {
  customerConversationsOrder,
  groupByCustomer,
  hiddenBySnooze,
} from "../../selectors-workspace";

import { ConversationRow, CustomerRow } from "./ListItem";
import { useNow } from "./use-now";

import type { ChatConversation } from "../../schemas";
import type { CustomerGroup } from "../../selectors-workspace";
import type { WorkspaceFilters } from "./useWorkspaceFilters";

const EMPTY = "rounded-none border-0 bg-transparent px-4 whitespace-normal";

function RowSkeleton() {
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-3 px-2.5 py-3" aria-hidden>
      <Skeleton className="size-10 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
      <Skeleton className="h-3 w-9" />
    </div>
  );
}

/**
 * An opened customer's conversations: ALL of them the caller reads (`customerId=` page after page, no scope flag, no
 * quick filter; snoozed ones hidden until their time), not only those of the loaded page — a customer's conversations may sit on several
 * pages or outside the filter. The page's rows show until that answer comes.
 */
function CustomerConversations({
  group,
  enabled,
  hrefOf,
  selectedId,
  meId,
  now,
}: {
  group: CustomerGroup;
  enabled: boolean;
  hrefOf: (id: string) => string;
  selectedId: string | null;
  meId: string | null;
  now: number;
}) {
  const query = useCustomerConversations(group.customerId, enabled);
  const loaded = query.data ?? [];
  const rows: ChatConversation[] = customerConversationsOrder(
    (loaded.length > 0 ? loaded : group.conversations).filter((c) => !hiddenBySnooze(c, now)),
  );
  return rows.map((item) => (
    <li key={item.id}>
      <ConversationRow
        item={item}
        href={hrefOf(item.id)}
        selected={item.id === selectedId}
        meId={meId}
        now={now}
      />
    </li>
  ));
}

/**
 * The rows of the list pane, one per customer (owner feedback 2026-12-04): skeleton, error with retry, the two empty
 * states, rows, pager. A customer with several conversations opens in place; the one holding the open conversation is
 * open from the start, so that conversation stays in sight.
 */
export function ListBody({
  filters,
  canRead,
  selectedId,
  meId,
}: {
  filters: WorkspaceFilters;
  canRead: boolean;
  selectedId: string | null;
  meId: string | null;
}) {
  const query = useInbox(filters.params, canRead && filters.ready);
  // KE-HOACH sales-owner §6: the queue shows who owns each customer (BR-S05: the queue holds unowned ones)
  const owners = useSalesOwners(query.data?.items.map((item) => item.customerId) ?? []);
  const search = useSearchParams().toString();
  const now = useNow();
  // A customer opened or closed by hand; otherwise open only when it holds the open conversation
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const hrefOf = (id: string) => `${ADMIN_ROUTES.chat.detail(id)}${search ? `?${search}` : ""}`;

  if (query.isPending)
    return (
      <div className="px-2" role="status" aria-label={CHAT_LIST_LABELS.listAria}>
        {[0, 1, 2, 3, 4].map((key) => (
          <RowSkeleton key={key} />
        ))}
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
    return filters.filtered ? (
      <EmptyState
        className={EMPTY}
        icon={<SearchX className="size-7" />}
        title={CHAT_LIST_LABELS.noMatchTitle}
        action={
          <Button size="sm" variant="outline" onClick={filters.reset}>
            {CHAT_LIST_LABELS.clearFilters}
          </Button>
        }
      />
    ) : (
      <EmptyState
        className={EMPTY}
        icon={<MessagesSquare className="size-7" />}
        title={CHAT_LIST_LABELS.emptyTitle}
      />
    );
  const { hasNext, hasPrevious } = query.data;
  const groups = groupByCustomer(
    query.data.items.filter((item) => !hiddenBySnooze(item, now)),
    now,
  );
  const isOpen = (group: CustomerGroup) =>
    toggled.get(group.customerId) ?? group.conversations.some((c) => c.id === selectedId);
  const toggle = (group: CustomerGroup) =>
    setToggled((before) => new Map(before).set(group.customerId, !isOpen(group)));
  return (
    <>
      <ul aria-label={CHAT_LIST_LABELS.listAria} className="space-y-0.5 px-2 pb-2">
        {groups.map((group) => {
          const expanded = isOpen(group);
          return (
            <li key={group.customerId}>
              <CustomerRow
                group={group}
                hrefOf={hrefOf}
                selectedId={selectedId}
                ownerLine={salesOwnerLine(owners.get(group.customerId))}
                expanded={expanded}
                onToggle={() => toggle(group)}
                meId={meId}
                now={now}
              >
                {expanded && (
                  <CustomerConversations
                    group={group}
                    enabled={canRead}
                    hrefOf={hrefOf}
                    selectedId={selectedId}
                    meId={meId}
                    now={now}
                  />
                )}
              </CustomerRow>
            </li>
          );
        })}
      </ul>
      {(hasNext || hasPrevious) && (
        <div className="flex justify-between gap-2 px-4 pb-3">
          <Button
            size="sm"
            variant="outline"
            disabled={!hasPrevious}
            onClick={() => filters.setPage(filters.page - 1)}
          >
            {CHAT_LIST_LABELS.previous}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!hasNext}
            onClick={() => filters.setPage(filters.page + 1)}
          >
            {CHAT_LIST_LABELS.next}
          </Button>
        </div>
      )}
    </>
  );
}
