"use client";

import { MessageCircleQuestion } from "lucide-react";
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";

import { CHAT_INTERNAL_REQUEST_PERMISSIONS, CHAT_PERMISSIONS } from "@/constants";
import {
  CHAT_INTERNAL_REQUEST_LABELS as L,
  CHAT_INTERNAL_REQUEST_SIDES,
  CHAT_INTERNAL_REQUEST_STATUS_LABELS,
  CHAT_INTERNAL_REQUEST_STATUSES,
} from "@/constants/labels-chat-actions";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useInboxCounts, useInternalRequests } from "../../queries-workspace";

import { requestColumns } from "./request-columns";

import type { ChatInternalRequestSide } from "@/constants/labels-chat-actions";

const TAB_IDS = "internal-requests";
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";
const PAGE_SIZE = 20;

const EMPTY_TITLE = {
  ALL: L.emptyAll,
  ASSIGNED: L.emptyAssigned,
  ASKED: L.emptyAsked,
} as const satisfies Record<ChatInternalRequestSide, string>;

const FILTERS = {
  side: parseAsStringLiteral(CHAT_INTERNAL_REQUEST_SIDES).withDefault("ALL"),
  status: parseAsStringLiteral(CHAT_INTERNAL_REQUEST_STATUSES),
  page: parseAsInteger.withDefault(1),
};

function RequestsContent() {
  const [url, setUrl] = useQueryStates(FILTERS);
  const query = useInternalRequests(
    { side: url.side, status: url.status ?? undefined, page: url.page - 1, size: PAGE_SIZE },
    true,
  );
  // The counts live under chat-conversations:READ: a consultee without chat read simply sees no number
  const counts = useInboxCounts(useCan(CHAT_PERMISSIONS.read));
  const filtered = !!url.status;
  const columns = withHeaderFilters(requestColumns(url.side), {
    status: (
      <HeaderOptionFilter
        label={L.status}
        value={url.status}
        options={CHAT_INTERNAL_REQUEST_STATUSES.map((value) => ({
          value,
          label: CHAT_INTERNAL_REQUEST_STATUS_LABELS[value],
        }))}
        onChange={(value) =>
          void setUrl({
            status: CHAT_INTERNAL_REQUEST_STATUSES.find((status) => status === value) ?? null,
            page: 1,
          })
        }
        searchPlaceholder={L.status}
        emptyLabel={L.allStatuses}
      />
    ),
  });
  const data = query.data;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.listTitle}</h1>
      <PageTabs
        inline
        className="mb-4"
        idPrefix={TAB_IDS}
        ariaLabel={L.listTitle}
        value={url.side}
        onChange={(side) => void setUrl({ side, page: 1 })}
        tabs={CHAT_INTERNAL_REQUEST_SIDES.map((side) => ({
          value: side,
          label: L.sides[side],
          count:
            side === "ASSIGNED" ? counts.data?.internalRequestsAssigned || undefined : undefined,
        }))}
      />
      <PageTabPanel idPrefix={TAB_IDS} value={url.side}>
        {query.isPending ? (
          <PageSkeleton variant="list" />
        ) : query.isError ? (
          <Notice tone="danger">
            {chatErrorMessage(query.error)}{" "}
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              {L.retry}
            </Button>
          </Notice>
        ) : (
          <DataTable
            data={data?.items ?? []}
            columns={columns}
            rowKey={(row) => row.id}
            caption={L.caption}
            stickyHeader
            serverPagination={
              data && {
                page: data.page,
                size: data.size,
                totalElements: data.totalElements,
                totalPages: data.totalPages,
                hasNext: data.hasNext,
                hasPrevious: data.hasPrevious,
                onPageChange: (page) => void setUrl({ page: page + 1 }),
                onPageSizeChange: () => void setUrl({ page: 1 }),
              }
            }
            emptyState={
              data && data.items.length > 0 ? undefined : (
                <EmptyState
                  className={IN_TABLE}
                  icon={<MessageCircleQuestion className="size-8" />}
                  title={filtered ? L.noMatch : EMPTY_TITLE[url.side]}
                  description={filtered ? undefined : L.emptyDescription}
                  action={
                    filtered ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void setUrl({ status: null, page: 1 })}
                      >
                        {L.clearFilters}
                      </Button>
                    ) : undefined
                  }
                />
              )
            }
          />
        )}
      </PageTabPanel>
    </div>
  );
}

/**
 * D4 "Câu hỏi nội bộ" (`/admin/chat/requests`): questions asked of me / by me, or both (the first tab, the default);
 * every tab lists the question changed last first. The person asked may hold no chat read
 * at all (Kế toán, Quản lý kho): this page never shows a conversation (16 BR-16).
 */
export function InternalRequestsScreen() {
  return (
    <PermissionBoundary permissions={[CHAT_INTERNAL_REQUEST_PERMISSIONS.viewPage]} variant="list">
      <RequestsContent />
    </PermissionBoundary>
  );
}
