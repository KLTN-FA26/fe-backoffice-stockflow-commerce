"use client";

import { parseAsInteger, useQueryStates } from "nuqs";
import { PackageCheck } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { HANDOVER_GRANT_MAX_PAGE_SIZE, HANDOVER_GRANT_PAGE_SIZE } from "@/constants/payment";
import { useAuthStore } from "@/lib/auth/auth-store";
import { formatDateTime, formatDayMonth } from "@/lib/format/date";
import { useHandoverGrants } from "@/lib/references/handover-grants";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { Skeleton } from "@/components/shared/Skeleton";
import { CELL } from "@/components/shared/column-helpers";

import { CodeLink } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { HandoverGrant } from "@/lib/references/handover-grants";

const L = PAYMENT_LABELS.handoverGrants;
const DASH = "—";
const MUTED = "text-ink-tertiary block text-xs";
const PAGE_SIZES = [10, 20, 50] as const;

/** "Đợt k (dd/MM–dd/MM)" theo cửa sổ giao BE gửi kèm; thiếu cửa sổ thì "Đợt k". */
function batchText(grant: HandoverGrant): string {
  if (grant.batchSeq == null) return DASH;
  if (grant.batchWindowStart && grant.batchWindowEnd)
    return L.batchWindow(
      grant.batchSeq,
      formatDayMonth(grant.batchWindowStart),
      formatDayMonth(grant.batchWindowEnd),
    );
  return L.batchSeq(grant.batchSeq);
}

/** Tên người cho do BE gửi; thiếu tên mà là chính người xem thì "Bạn" — không bao giờ hiện id (BO-UX-6). */
function GrantByCell({ grant }: { grant: HandoverGrant }) {
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  return <>{grant.grantedByName ?? (grant.grantedBy === meId ? L.me : DASH)}</>;
}

const COLUMNS: ColumnDef<HandoverGrant>[] = [
  {
    key: "order",
    header: L.order,
    cell: (grant) =>
      grant.orderNumber ? (
        <CodeLink
          href={ADMIN_ROUTES.orders.payment(grant.orderId)}
          permission={ORDER_PERMISSIONS.viewPage}
        >
          {grant.orderNumber}
        </CodeLink>
      ) : (
        DASH
      ),
  },
  { key: "batch", header: L.batch, cell: batchText },
  {
    key: "state",
    header: L.state,
    cell: (grant) =>
      grant.live || !grant.revokedAt ? (
        L.live
      ) : (
        <span className="text-ink-tertiary">
          {L.revoked(formatDateTime(grant.revokedAt))}
          {grant.revokedByName && <span className={MUTED}>{L.revokedBy(grant.revokedByName)}</span>}
        </span>
      ),
  },
  { key: "reason", header: L.reason, cell: (grant) => grant.reason },
  { key: "by", header: L.by, cell: (grant) => <GrantByCell grant={grant} /> },
  {
    key: "at",
    header: L.at,
    cell: (grant) => <span className={CELL.date}>{formatDateTime(grant.grantedAt)}</span>,
  },
];

const TABLE_COLUMNS = moneyTableColumns(COLUMNS, {
  order: "code",
  batch: "status",
  by: "status",
  at: "date",
  state: "status",
  reason: "note",
});

const PARSERS = {
  grantPage: parseAsInteger.withDefault(1),
  grantSize: parseAsInteger.withDefault(HANDOVER_GRANT_PAGE_SIZE),
};

/**
 * K5, tab "Cho giao trước" của Kế toán: mọi lần Sale cho một đợt giao bàn giao trước khi thu, mới nhất trước (BE sắp),
 * kèm số đơn, đợt giao và cửa sổ giao, tên người cho / người huỷ. Chỉ để theo dõi: tiền của đợt vẫn nợ ở danh sách đợt.
 * Phân trang theo tổng BE gửi; trang và cỡ trang trên URL (`grantPage`, `grantSize`, không đụng `page` của tab đợt).
 */
export function HandoverGrantList() {
  const [q, setQ] = useQueryStates(PARSERS);
  const size = Math.min(Math.max(1, q.grantSize), HANDOVER_GRANT_MAX_PAGE_SIZE);
  const page = Math.max(1, q.grantPage);
  const query = useHandoverGrants({ page: page - 1, size }, true);

  if (query.isError)
    return (
      <p className="text-ink-secondary text-sm">
        {L.loadError}{" "}
        <button
          type="button"
          className="text-accent-text hover:underline"
          onClick={() => void query.refetch()}
        >
          {L.retry}
        </button>
      </p>
    );
  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  const data = query.data;
  return (
    <DataTable
      columns={TABLE_COLUMNS}
      data={data.items}
      rowKey={(grant) => grant.id}
      stickyHeader
      emptyState={<EmptyState icon={<PackageCheck className="size-8" />} title={L.emptyTitle} />}
      caption={L.caption(data.items.length, data.totalElements)}
      pageSize={size}
      pageSizeOptions={PAGE_SIZES}
      serverPagination={{
        page: data.page,
        size: data.size,
        totalElements: data.totalElements,
        totalPages: data.totalPages,
        hasNext: data.hasNext,
        hasPrevious: data.hasPrevious,
        onPageChange: (next) => void setQ({ grantPage: next + 1 }),
        onPageSizeChange: (next) => void setQ({ grantSize: next, grantPage: 1 }),
      }}
    />
  );
}
