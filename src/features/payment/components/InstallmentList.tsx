"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { CalendarClock, Landmark, MessageSquare, ReceiptText } from "lucide-react";

import { ADMIN_ROUTES, CHAT_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
  PAYMENT_STORAGE_KEYS,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { allowedInstallmentActions } from "../lifecycle";
import { installmentRef } from "../selectors";

import { INSTALLMENT_COPY } from "./copy";
import {
  buildInstallmentColumns,
  INSTALLMENT_COLUMNS,
  INSTALLMENT_DEFAULT_COLUMNS,
  INSTALLMENT_LOCKED_COLUMNS,
} from "./installment-columns";
import { CollectNow } from "./CollectNow";
import { HandoverGrantList } from "./HandoverGrantList";
import { InstallmentFilters } from "./InstallmentFilters";
import { useRecordedReceipt } from "./ReceiptRecordedNotice";
import { RecordReceiptDialog } from "./RecordReceiptDialog";
import { useInstallmentListState } from "./useInstallmentListState";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { Installment } from "../types";

const L = PAYMENT_LABELS.installments;
const G = PAYMENT_LABELS.handoverGrants;
const VIEWS = ["collect", "installments", "grants"] as const;
type View = (typeof VIEWS)[number];
/** What the address may say about the full list; a link with any of these means that list, not "Cần thu". */
const LIST_FILTERS = {
  status: parseAsString,
  milestone: parseAsString,
  owing: parseAsString,
  reached: parseAsString,
  overdue: parseAsString,
  dueBefore: parseAsString,
  customerId: parseAsString,
  orderId: parseAsString,
  search: parseAsString,
  sort: parseAsString,
  page: parseAsString,
};
const TAB_ID = "installments-view";

function InstallmentTable({ canRead }: { canRead: boolean }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const s = useInstallmentListState(canRead);
  const [recording, setRecording] = useState<Installment | null>(null);
  const recorded = useRecordedReceipt();
  const columnState = useColumnVisibility(
    PAYMENT_STORAGE_KEYS.installmentsColumns,
    INSTALLMENT_COLUMNS,
    { defaults: INSTALLMENT_DEFAULT_COLUMNS, locked: INSTALLMENT_LOCKED_COLUMNS },
  );
  const canOpenDebt = can(RECEIVABLES_REPORT_PERMISSIONS.viewPage);
  const canOpenChat = can(CHAT_PERMISSIONS.viewPage);
  const actionsOf = (row: Installment): RowAction[] => [
    ...(allowedInstallmentActions(row, can).includes("recordReceipt")
      ? [
          {
            label: PAYMENT_LABELS.receipts.createAction,
            icon: ReceiptText,
            onSelect: () => setRecording(row),
          },
        ]
      : []),
    ...(canOpenChat
      ? [
          {
            label: L.openChat,
            icon: MessageSquare,
            href: ADMIN_ROUTES.chat.ofCustomer(row.customerId),
          },
        ]
      : []),
    ...(canOpenDebt
      ? [
          {
            label: PAYMENT_LABELS.order.customerDebt,
            icon: Landmark,
            href: PAYMENT_ROUTES.receivablesOf(row.customerId),
          },
        ]
      : []),
  ];
  // A reader with none of these rights has no menu on any row: the column would only be empty
  const hasActions = can(PAYMENT_RECEIPT_PERMISSIONS.create) || canOpenChat || canOpenDebt;
  const columns = buildInstallmentColumns(
    hasActions
      ? (row) => (
          // Tên truy cập mang hợp đồng + đợt: mỗi dòng một menu phân biệt được (BO-UX-11)
          <RowActionsMenu
            label={`Thao tác với ${row.contractNumber} ${installmentRef(row)}`}
            actions={actionsOf(row)}
          />
        )
      : undefined,
  ).filter((column) => columnState.visible.some((key) => key === column.key));

  return (
    <>
      {recorded.notice && <div className="mb-3">{recorded.notice}</div>}
      {canRead && <InstallmentFilters s={s} columns={columnState} />}
      <ServerTableBody
        emptyInTable
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.installmentId}
        onRowClick={(row) => router.push(PAYMENT_ROUTES.installments.detail(row.installmentId))}
        flagRow={(row) => row.overdue}
        noun="đợt thanh toán"
        errorCopy={INSTALLMENT_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <CalendarClock className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.goToPage}
        onPageSizeChange={s.changePageSize}
        sorting={s.sorting}
        stickyHeader
      />
      <RecordReceiptDialog
        installment={recording}
        onClose={() => setRecording(null)}
        onRecorded={recorded.onRecorded}
      />
    </>
  );
}

/**
 * Ba tab cùng quyền đọc đợt: "Cần thu" (mở ra thấy ngay, chủ dự án chốt 29/12/2026), "Tất cả đợt" để tra cứu, và "Cho giao
 * trước" (K5) — nhật ký các đợt giao Sale cho bàn giao trước khi thu. Tab nằm trên URL (`?view=`).
 */
function InstallmentListContent() {
  const canRead = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS));
  const [filters, setFilters] = useQueryStates(LIST_FILTERS);
  // Links from the home page, the reports and the notifications carry filters of the full list and name no tab
  const linkedToList = view === null && Object.values(filters).some((value) => value !== null);
  // Named once arrived, so that clearing the filters leaves the reader in the list
  useEffect(() => {
    if (linkedToList) void setView("installments");
  }, [linkedToList, setView]);
  const shown: View = !canRead ? "collect" : (view ?? (linkedToList ? "installments" : "collect"));
  const show = (next: View) => {
    if (next === "collect") void setFilters(null);
    void setView(next === "collect" ? null : next);
  };
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <PageTabs<View>
          tabs={[
            { value: "collect", label: L.collect.tab },
            { value: "installments", label: L.collect.tabAll },
            { value: "grants", label: G.tab },
          ]}
          value={shown}
          onChange={show}
          idPrefix={TAB_ID}
          ariaLabel={L.pageTitle}
        />
      )}
      <PageTabPanel idPrefix={TAB_ID} value={shown}>
        {shown === "collect" ? (
          <CollectNow canRead={canRead} />
        ) : shown === "grants" ? (
          <HandoverGrantList />
        ) : (
          <InstallmentTable canRead={canRead} />
        )}
      </PageTabPanel>
    </div>
  );
}

/** Danh sách đợt thanh toán của hợp đồng đã ký (docs 15 §4.1, §5.1): lọc, theo dõi quá hạn, lập phiếu thu. */
export function InstallmentList() {
  return (
    <PermissionBoundary permissions={[PAYMENT_INSTALLMENT_PERMISSIONS.viewPage]} variant="list">
      <InstallmentListContent />
    </PermissionBoundary>
  );
}
