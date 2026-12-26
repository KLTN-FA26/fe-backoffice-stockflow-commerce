"use client";

import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { parseAsBoolean, useQueryStates } from "nuqs";

import { ADMIN_ROUTES, CUSTOMER_CREDIT_PROFILE_PERMISSIONS } from "@/constants";
import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useCreditPositions } from "@/lib/references/credit-positions";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { PAYMENT_SCHEDULE_QUEUE_LABELS as L } from "../labels";
import { usePaymentScheduleQueue } from "../queries";

import { buildQueueColumns } from "./queue-columns";

const NO_SORT = new Set<string>();
const TABS_ID = "payment-schedules";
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
  // What each customer on the page owes already: one read for all of them, for who may read credit at all
  const canReadCredit = useCan(CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read);
  const customerIds = (query.data?.items ?? []).map((row) => row.customerId);
  const credit = useCreditPositions(customerIds, canReadCredit);
  // Tab là cách xem, không phải bộ lọc: mỗi tab có chữ rỗng riêng; chỉ "Khách của tôi" là bộ lọc người dùng chọn
  const filtered = url.responsibleToMe === true;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <PageTabs<View>
        tabs={VIEW_OPTIONS}
        value={view}
        idPrefix={TABS_ID}
        ariaLabel={L.viewGroup}
        onChange={(value) => {
          void setUrl({ awaitingApproval: VIEW_TO_URL[value] });
          paged.resetPage();
        }}
      />
      <PageTabPanel idPrefix={TABS_ID} value={view}>
        <ServerTableBody
          query={query}
          canRead={canRead}
          columns={buildQueueColumns(canReadCredit ? credit.data : null)}
          rowKey={(row) => row.customerId}
          onRowClick={(row) => router.push(ADMIN_ROUTES.customers.paymentSchedule(row.customerId))}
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
      </PageTabPanel>
    </div>
  );
}

/**
 * Hàng chờ duyệt lịch thanh toán mặc định của Kế toán (HOP-DONG-API-1 §E4, S-3): khách, trạng thái duyệt, phần trả sau giao
 * và hạn, hạn mức / dư nợ hiện tại, Sale phụ trách, đặt lúc nào và bởi ai; mở ra là tab "Tất cả" (mọi lịch), mỗi tab lịch đổi
 * gần nhất trước. Tên khách và cả dòng mở lịch trên trang khách, nơi duyệt. Gate `customer-payment-schedules:APPROVE` +
 * `:READ` (UI-only — BE kiểm lại).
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
