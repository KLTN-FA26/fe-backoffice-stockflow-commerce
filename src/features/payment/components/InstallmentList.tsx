"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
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
import { HandoverGrantList } from "./HandoverGrantList";
import { InstallmentFilters } from "./InstallmentFilters";
import { InstallmentKpis } from "./InstallmentKpis";
import { useRecordedReceipt } from "./ReceiptRecordedNotice";
import { RecordReceiptDialog } from "./RecordReceiptDialog";
import { useInstallmentListState } from "./useInstallmentListState";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { Installment } from "../types";

const L = PAYMENT_LABELS.installments;
const G = PAYMENT_LABELS.handoverGrants;
const VIEWS = ["installments", "grants"] as const;
type View = (typeof VIEWS)[number];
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
      <InstallmentKpis canRead={canRead} scope={s.kpiScope} />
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
 * Hai tab cùng quyền đọc đợt: các đợt (mặc định) và "Cho giao trước" (K5) — nhật ký các đợt giao Sale cho bàn giao trước
 * khi thu, để Kế toán biết đợt nào đã ra khỏi kho mà tiền vẫn nợ. Tab nằm trên URL (`?view=`).
 */
function InstallmentListContent() {
  const canRead = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral(VIEWS).withDefault("installments"),
  );
  const shown: View = canRead ? view : "installments";
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <PageTabs<View>
          tabs={[
            { value: "installments", label: G.tabInstallments },
            { value: "grants", label: G.tab },
          ]}
          value={shown}
          onChange={(next) => void setView(next === "installments" ? null : next)}
          idPrefix={TAB_ID}
          ariaLabel={L.pageTitle}
        />
      )}
      <PageTabPanel idPrefix={TAB_ID} value={shown}>
        {shown === "grants" ? <HandoverGrantList /> : <InstallmentTable canRead={canRead} />}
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
