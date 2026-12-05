"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { parseAsBoolean, useQueryStates } from "nuqs";

import { ADMIN_ROUTES } from "@/constants";
import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDateTime } from "@/lib/format/date";
import { formatRatePercent } from "@/lib/format/number";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { PAYMENT_SCHEDULE_QUEUE_LABELS as L } from "../labels";
import { usePaymentScheduleQueue } from "../queries";
import { afterDeliveryShare } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PaymentScheduleQueueRow } from "../types";

const C = L.columns;
const NO_SORT = new Set<string>();
type View = "all" | "awaiting" | "configured";
const VIEW_OPTIONS = [
  { value: "all", label: L.all },
  { value: "awaiting", label: L.awaiting },
  { value: "configured", label: L.configured },
] as const;
/** Tab ↔ tham số BE `awaitingApproval` trên URL: bỏ trống = Tất cả (mặc định), true = Chờ duyệt, false = Đã duyệt. */
const VIEW_TO_URL: Record<View, boolean | null> = { all: null, awaiting: true, configured: false };
const viewOf = (awaitingApproval: boolean | null): View =>
  awaitingApproval === null ? "all" : awaitingApproval ? "awaiting" : "configured";

/** Tab "Lịch thanh toán" của hồ sơ khách — nơi xem đủ lịch và duyệt (`?tab=payment-schedule`, §E4). */
const scheduleTab = (customerId: string) =>
  `${ADMIN_ROUTES.customers.detail(customerId)}?tab=payment-schedule`;

const COLUMNS: ColumnDef<PaymentScheduleQueueRow>[] = [
  {
    key: "customer",
    header: C.customer,
    cell: (row) => (
      <span className="flex min-w-0 flex-col">
        <span className="text-ink-primary font-medium">{row.customerName ?? "—"}</span>
        {row.customerCode && (
          <span className="text-ink-tertiary font-mono text-xs">{row.customerCode}</span>
        )}
      </span>
    ),
  },
  {
    key: "salesOwner",
    header: C.salesOwner,
    cell: (row) => row.salesOwnerName ?? L.noOwner,
  },
  { key: "setBy", header: C.setBy, cell: (row) => row.schedule.setByName ?? "—" },
  {
    key: "setAt",
    header: C.setAt,
    cell: (row) => (
      <span className="tabular-nums">
        {row.schedule.setAt ? formatDateTime(row.schedule.setAt) : "—"}
      </span>
    ),
  },
  {
    key: "afterDelivery",
    header: C.afterDelivery,
    align: "right",
    cell: (row) => (
      <span className="tabular-nums">{formatRatePercent(afterDeliveryShare(row.schedule))}</span>
    ),
  },
  {
    key: "actions",
    header: C.action,
    cell: (row) => (
      <Link
        href={scheduleTab(row.customerId)}
        className="text-accent-text font-medium hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {L.open}
      </Link>
    ),
  },
];

function QueueContent() {
  const router = useRouter();
  const canRead = useCan(PAYMENT_SCHEDULE_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminPaymentSchedulesConfig, NO_SORT);
  // Tham số BE trên URL, cùng tên (`awaitingApproval` bỏ trống = tất cả, `responsibleToMe`) — liên kết ô việc mở đúng hàng chờ
  const [url, setUrl] = useQueryStates({
    awaitingApproval: parseAsBoolean,
    responsibleToMe: parseAsBoolean,
  });
  const view = viewOf(url.awaitingApproval);
  const query = usePaymentScheduleQueue(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      awaitingApproval: url.awaitingApproval ?? undefined,
      responsibleToMe: url.responsibleToMe === true || undefined,
    },
    { enabled: canRead },
  );
  // Tab là cách xem, không phải bộ lọc: mỗi tab có chữ rỗng riêng; chỉ "Khách của tôi" là bộ lọc người dùng chọn
  const filtered = url.responsibleToMe === true;

  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <SegmentedControl
        label={L.viewGroup}
        value={view}
        options={VIEW_OPTIONS}
        onChange={(value) => {
          void setUrl({ awaitingApproval: VIEW_TO_URL[value] });
          paged.resetPage();
        }}
      />
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={COLUMNS}
        rowKey={(row) => row.customerId}
        onRowClick={(row) => router.push(scheduleTab(row.customerId))}
        noun={L.noun}
        errorCopy={L.copy}
        hasFilters={filtered}
        onClearFilters={() => {
          void setUrl({ awaitingApproval: null, responsibleToMe: null });
          paged.resetPage();
        }}
        empty={{
          icon: <CalendarClock className="size-8" />,
          title: L.empty[view].title,
          description: L.empty[view].description,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Hàng chờ duyệt lịch thanh toán mặc định của Kế toán (HOP-DONG-API-1 §E4, S-3): khách, Sale phụ trách, người đặt / lúc,
 * phần trả sau giao; mở ra là tab "Tất cả" (mọi lịch), mỗi tab lịch đổi gần nhất trước; mở tab lịch của khách để duyệt. Gate `customer-payment-schedules:APPROVE` + `:READ`
 * (UI-only — BE kiểm lại).
 */
export function PaymentScheduleQueue() {
  return (
    <PermissionBoundary
      permissions={[PAYMENT_SCHEDULE_PERMISSIONS.approve, PAYMENT_SCHEDULE_PERMISSIONS.read]}
      variant="list"
    >
      <QueueContent />
    </PermissionBoundary>
  );
}
