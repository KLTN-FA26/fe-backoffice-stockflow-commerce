"use client";

import { useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessagesSquare, SearchX } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { ApiError } from "@/lib/api/error";
import { salesOwnerLine } from "@/lib/references/sales-owner-access";
import { useSalesOwners } from "@/lib/references/sales-owner-queries";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useCustomerConversations, useInbox } from "../../queries";
import {
  groupByCustomer,
  hiddenBySnooze,
  splitCustomerConversations,
} from "../../selectors-workspace";

import { ConversationRow, CustomerRow, OlderToggle } from "./ListItem";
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
 * An opened customer's conversations: ALL of them the caller reads (`customerId=` page after page, every status, snoozed
 * ones too; no scope flag, no quick filter), not only those of the loaded page — a customer's conversations may sit on
 * other pages, outside the tab or filter, snoozed or ended. Those still going first, the ended ones behind "Cũ (n)". The
 * page's rows show until the answer comes; a failed load keeps them and offers a retry.
 */
function CustomerConversations({
  group,
  query,
  hrefOf,
  selectedId,
  meId,
  now,
}: {
  group: CustomerGroup;
  query: ReturnType<typeof useCustomerConversations>;
  hrefOf: (id: string) => string;
  selectedId: string | null;
  meId: string | null;
  now: number;
}) {
  const olderId = useId();
  const { current, older } = splitCustomerConversations(query.data ?? group.conversations);
  const [olderToggled, setOlderToggled] = useState<boolean | null>(null);
  const olderOpen = olderToggled ?? older.some((c) => c.id === selectedId);
  const row = (item: ChatConversation) => (
    <li key={item.id}>
      <ConversationRow
        item={item}
        href={hrefOf(item.id)}
        selected={item.id === selectedId}
        meId={meId}
        now={now}
      />
    </li>
  );
  return (
    <>
      {current.map(row)}
      {query.isPending && (
        <li role="status" className="text-ink-tertiary px-2.5 py-1.5 text-xs">
          {CHAT_LIST_LABELS.loadingConversations}
        </li>
      )}
      {query.isError && (
        <li role="alert" className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
          <span className="text-ink-secondary">{CHAT_LIST_LABELS.loadError}</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs"
            onClick={() => void query.refetch()}
          >
            {CHAT_LIST_LABELS.retry}
          </Button>
        </li>
      )}
      {older.length > 0 && (
        <li>
          <OlderToggle
            count={older.length}
            expanded={olderOpen}
            onToggle={() => setOlderToggled(!olderOpen)}
            controls={olderId}
          />
          {olderOpen && (
            <ul
              id={olderId}
              aria-label={CHAT_LIST_LABELS.older(older.length)}
              className="space-y-0.5"
            >
              {older.map(row)}
            </ul>
          )}
        </li>
      )}
    </>
  );
}

/** One customer of the list: its row, and once opened every conversation of the customer (loaded on opening). */
function CustomerEntry({
  group,
  canRead,
  expanded,
  onToggle,
  ownerLine,
  hrefOf,
  selectedId,
  meId,
  now,
}: {
  group: CustomerGroup;
  canRead: boolean;
  expanded: boolean;
  onToggle: () => void;
  ownerLine: string | null;
  hrefOf: (id: string) => string;
  selectedId: string | null;
  meId: string | null;
  now: number;
}) {
  const query = useCustomerConversations(group.customerId, canRead && expanded);
  const total = query.data ? splitCustomerConversations(query.data).current.length : undefined;
  return (
    <CustomerRow
      group={group}
      hrefOf={hrefOf}
      selectedId={selectedId}
      ownerLine={ownerLine}
      expanded={expanded}
      onToggle={onToggle}
      total={total}
      meId={meId}
      now={now}
    >
      {expanded && (
        <CustomerConversations
          group={group}
          query={query}
          hrefOf={hrefOf}
          selectedId={selectedId}
          meId={meId}
          now={now}
        />
      )}
    </CustomerRow>
  );
}

/**
 * The rows of the list pane, one per customer (owner feedback 2026-12-04): skeleton, error with retry, the two empty
 * states, rows, pager. Every customer opens in place onto all its conversations; one with several on the page that holds
 * the open conversation is open from the start, so that conversation stays in sight.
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
        {/* A refusal (4xx) says why; a server or network failure gets the short line, not the server's text */}
        <p className="text-ink-primary">
          {query.error instanceof ApiError && query.error.status < 500
            ? chatErrorMessage(query.error)
            : CHAT_LIST_LABELS.loadError}
        </p>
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
  // A customer of one conversation on the page opens only by hand: its row is already the open conversation's link
  const isOpen = (group: CustomerGroup) =>
    toggled.get(group.customerId) ??
    (group.conversations.length > 1 && group.conversations.some((c) => c.id === selectedId));
  const toggle = (group: CustomerGroup) =>
    setToggled((before) => new Map(before).set(group.customerId, !isOpen(group)));
  return (
    <>
      <ul aria-label={CHAT_LIST_LABELS.listAria} className="space-y-0.5 px-2 pb-2">
        {groups.map((group) => (
          <li key={group.customerId}>
            <CustomerEntry
              group={group}
              canRead={canRead}
              expanded={isOpen(group)}
              onToggle={() => toggle(group)}
              ownerLine={salesOwnerLine(owners.get(group.customerId))}
              hrefOf={hrefOf}
              selectedId={selectedId}
              meId={meId}
              now={now}
            />
          </li>
        ))}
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
