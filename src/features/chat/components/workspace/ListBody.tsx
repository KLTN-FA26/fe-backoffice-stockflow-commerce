"use client";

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
import { useInbox } from "../../queries";

import { ListItem } from "./ListItem";
import { useNow } from "./use-now";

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

/** The rows of the list pane: skeleton, error with retry, the two empty states, rows, pager. */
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
        description={CHAT_LIST_LABELS.noMatchDescription}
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
        description={CHAT_LIST_LABELS.emptyDescription}
      />
    );
  const { hasNext, hasPrevious } = query.data;
  return (
    <>
      <ul aria-label={CHAT_LIST_LABELS.listAria} className="space-y-0.5 px-2 pb-2">
        {query.data.items.map((item) => (
          <li key={item.id}>
            <ListItem
              item={item}
              href={hrefOf(item.id)}
              selected={item.id === selectedId}
              ownerLine={salesOwnerLine(owners.get(item.customerId))}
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
