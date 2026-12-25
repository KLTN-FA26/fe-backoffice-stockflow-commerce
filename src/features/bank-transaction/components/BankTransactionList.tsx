"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { ArrowLeftRight, Eye, Link2 } from "lucide-react";

import {
  BANK_TRANSACTION_API_STATUSES,
  BANK_TRANSACTION_DEFAULT_DIRECTION,
  BANK_TRANSACTION_LABELS,
  BANK_TRANSACTION_LIST_DIRECTIONS,
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
  BANK_TRANSACTION_STATUS_BY_API,
  BANK_TRANSACTION_STORAGE_KEYS,
  BANK_TRANSACTION_TABS,
} from "@/constants/bank-transaction";
import {
  columnSummaryItem,
  columnToolbarProps,
  useColumnVisibility,
} from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { statusLabelVi } from "@/lib/status-map";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import {
  HeaderDateRangeFilter,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { allowedBankTransactionActions } from "../lifecycle";
import { useBankTransactions } from "../queries";

import { AmountHeaderFilter } from "./AmountHeaderFilter";
import { AssignDialog } from "./AssignDialog";
import { BankSummary } from "./BankSummary";
import {
  BANK_TRANSACTION_COLUMN_KEYS,
  BANK_TRANSACTION_COLUMN_LABELS,
  BANK_TRANSACTION_COLUMNS,
  BANK_TRANSACTION_LOCKED_COLUMNS,
  BANK_TRANSACTION_STATUS_LABEL,
} from "./list-columns";
import { BANK_TRANSACTION_COPY } from "./primitives";

import type { BankTransactionApiStatus, BankTransactionTab } from "@/constants/bank-transaction";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { BankTransaction } from "../types";

const L = BANK_TRANSACTION_LABELS;
const TAB_IDS = "bank-transactions";
const NO_SORT = new Set<string>();

/** Ngày trên URL sai định dạng → chip hiện nguyên chữ (`formatDate` ném lỗi). */
function dayLabel(day: string): string {
  try {
    return formatDate(day);
  } catch {
    return day;
  }
}

/** Nhãn tiếng Việt của một trạng thái BE (cùng chữ với chấm trạng thái trong bảng). */
function statusLabel(status: BankTransactionApiStatus): string {
  const key = BANK_TRANSACTION_STATUS_BY_API[status];
  return statusLabelVi(key, "payment") ?? key;
}

function BankTransactionListContent() {
  const router = useRouter();
  const canRead = useCan(BANK_TRANSACTION_PERMISSIONS.read);
  const can = usePermissionChecker();
  const paged = usePagedList(BANK_TRANSACTION_STORAGE_KEYS.listConfig, NO_SORT);
  // Tab trên URL; mặc định "Tất cả" (WF05, chủ sở hữu chốt) — "Chờ xử lý" (NEEDS_REVIEW, hàng chờ của Kế toán) là tab chọn
  // thêm (`?tab=review`) hoặc mở từ link "Việc của bạn" (`?status=NEEDS_REVIEW`)
  const [tabParam, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(BANK_TRANSACTION_TABS).withDefault("all"),
  );
  // Một hoặc nhiều trạng thái BE trên URL, nối bằng dấu phẩy (`?status=RECEIVED` / `NEEDS_REVIEW` — link "Việc của bạn", §E2;
  // `?status=RECEIVED,NEEDS_REVIEW` — "Đã nhận, chưa khớp đợt" của màn tài chính): gửi BE nguyên văn để số trên thẻ bằng số
  // dòng. Đúng NEEDS_REVIEW là tab "Chờ xử lý"; còn lại lọc trong tab "Tất cả" (chip bỏ được).
  const [statuses, setStatuses] = useQueryState(
    "status",
    parseAsArrayOf(parseAsStringLiteral(BANK_TRANSACTION_API_STATUSES)),
  );
  const onlyNeedsReview = statuses?.length === 1 && statuses[0] === "NEEDS_REVIEW";
  const tab: BankTransactionTab = statuses?.length
    ? onlyNeedsReview
      ? "review"
      : "all"
    : tabParam;
  const statusFilter = statuses?.length && !onlyNeedsReview ? statuses : null;
  // Ngày ngân hàng ghi (BE `from` / `to`), lọc ở header cột "Thời điểm"
  const [from, setFrom] = useQueryState("from", parseAsString.withDefault(""));
  const [to, setTo] = useQueryState("to", parseAsString.withDefault(""));
  // Chiều giao dịch (BE `direction`, Sổ dòng tiền 05/12): mở trang = tiền vào, đúng mặc định hiện tại của BE; lọc ở header cột "Chiều"
  const [direction, setDirection] = useQueryState(
    "direction",
    parseAsStringLiteral(BANK_TRANSACTION_LIST_DIRECTIONS).withDefault(
      BANK_TRANSACTION_DEFAULT_DIRECTION,
    ),
  );
  const directionFiltered = direction !== BANK_TRANSACTION_DEFAULT_DIRECTION;
  // Đúng số tiền (BE `amount`, bo-25), lọc ở header cột "Số tiền"; gửi BE sau khi ngừng gõ
  const [amountParam, setAmount] = useQueryState("amount", parseAsString.withDefault(""));
  const amount = amountParam.replace(/\D/g, "");
  const amountQuery = useDebouncedValue(amount, 400);
  const [assigning, setAssigning] = useState<BankTransaction | null>(null);
  const review = tab === "review";
  // Một bộ lọc cho cả bảng lẫn dòng tổng (K2): tổng luôn là tổng của đúng các giao dịch bảng đang lọc
  const filters = {
    status: statuses?.length ? statuses.join(",") : review ? "NEEDS_REVIEW" : undefined,
    // Tiền vào là mặc định của BE: không gửi tham số (cùng lời gọi như trước, khớp lệnh đếm của "Việc của bạn"); dòng tổng
    // cùng chiều nên "Tổng tiền về" không cộng tiền ra
    direction: directionFiltered ? direction : undefined,
    from: from || undefined,
    to: to || undefined,
    amount: amountQuery ? Number(amountQuery) : undefined,
  };
  const query = useBankTransactions(
    { page: paged.apiPage, size: paged.pageSize, ...filters },
    { enabled: canRead },
  );
  // Số giao dịch chờ xử lý cho tab (cả hàng chờ, không theo lọc ngày): một trang 1 dòng, đọc `totalElements`
  const pending = useBankTransactions(
    { page: 0, size: 1, status: "NEEDS_REVIEW" },
    { enabled: canRead },
  );
  const hasDates = !!from || !!to;
  const hasFilters = hasDates || !!amount || !!statusFilter || directionFiltered;
  const clearDates = () => {
    void setFrom("");
    void setTo("");
    paged.resetPage();
  };
  const clearDirection = () => {
    void setDirection(null);
    paged.resetPage();
  };
  const clearAmount = () => {
    void setAmount("");
    paged.resetPage();
  };
  // Bỏ chip trạng thái → ở lại tab "Tất cả" (chip chỉ có ở tab này), không nhảy về hàng chờ
  const clearStatus = () => {
    void setStatuses(null);
    void setTab("all");
    paged.resetPage();
  };
  const clearAll = () => {
    clearDates();
    clearAmount();
    clearDirection();
    if (statusFilter) clearStatus();
  };

  const tabs = BANK_TRANSACTION_TABS.map((value) => ({
    value,
    label: L.tabs[value],
    count: value === "review" ? pending.data?.totalElements : undefined,
  }));

  const columnState = useColumnVisibility(
    BANK_TRANSACTION_STORAGE_KEYS.listColumns,
    BANK_TRANSACTION_COLUMN_KEYS,
    { locked: BANK_TRANSACTION_LOCKED_COLUMNS },
  );
  const shownColumns = BANK_TRANSACTION_COLUMNS.filter((column) =>
    columnState.visible.some((key) => key === column.key),
  );
  const columns = [
    ...withHeaderFilters(shownColumns, {
      transactionAt: (
        <HeaderDateRangeFilter
          label={L.dateFilterLabel}
          from={from}
          to={to}
          onChange={(range) => {
            void setFrom(range.from);
            void setTo(range.to);
            paged.resetPage();
          }}
        />
      ),
      direction: (
        <HeaderOptionFilter
          label={L.direction.filterLabel}
          value={direction}
          options={BANK_TRANSACTION_LIST_DIRECTIONS.map((value) => ({
            value,
            label: L.direction.labels[value],
          }))}
          onChange={(value) => {
            const next = BANK_TRANSACTION_LIST_DIRECTIONS.find((choice) => choice === value);
            void setDirection(next ?? null);
            paged.resetPage();
          }}
          searchPlaceholder={L.direction.searchPlaceholder}
          emptyLabel={L.direction.emptyOption}
        />
      ),
      amount: (
        <AmountHeaderFilter
          value={amount}
          onChange={(digits) => {
            void setAmount(digits);
            paged.resetPage();
          }}
        />
      ),
    }),
    rowActionsColumn<BankTransaction>((row) => {
      const actions: RowAction[] = [
        { label: L.viewDetail, icon: Eye, href: BANK_TRANSACTION_ROUTES.detail(row.id) },
      ];
      if (allowedBankTransactionActions(row.status, can, row.direction).includes("assign"))
        actions.push({ label: L.assignAction, icon: Link2, onSelect: () => setAssigning(row) });
      return { label: L.rowActions(formatMoney(row.amount, row.currency)), actions };
    }),
  ];

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {/* BE không có tham số tìm chữ: thanh chỉ có nhóm giao dịch, ẩn hiện cột và chip; lọc nằm ở header cột */}
      <ListToolbar
        {...columnToolbarProps(
          columnState,
          BANK_TRANSACTION_COLUMN_LABELS,
          BANK_TRANSACTION_COLUMN_KEYS,
        )}
        tools={
          <PageTabs<BankTransactionTab>
            inline
            tabs={tabs}
            value={tab}
            onChange={(next) => {
              void setTab(next);
              void setStatuses(null);
              paged.resetPage();
            }}
            idPrefix={TAB_IDS}
            ariaLabel={L.pageTitle}
          />
        }
        summaryItems={[
          {
            label: BANK_TRANSACTION_STATUS_LABEL,
            value: statusFilter
              ? statusFilter.map(statusLabel).join(L.statusChipSeparator)
              : "Tất cả",
            active: !!statusFilter,
            onClear: clearStatus,
          },
          {
            label: L.dateChip,
            value: `${from ? dayLabel(from) : "…"} – ${to ? dayLabel(to) : "…"}`,
            active: hasDates,
            onClear: clearDates,
          },
          {
            // Always said: the list opens on incoming money only, and the filter in the header is lit
            label: L.direction.chip,
            value: L.direction.labels[direction],
            active: true,
            onClear: directionFiltered ? clearDirection : undefined,
          },
          {
            label: L.amountChip,
            value: amount ? formatMoney(Number(amount), "VND") : "Tất cả",
            active: !!amount,
            onClear: clearAmount,
          },
          columnSummaryItem(columnState),
        ]}
        onResetAll={() => {
          clearAll();
          columnState.reset();
        }}
        resetDisabled={!hasFilters && !columnState.hasColumnConfig}
      />
      <PageTabPanel idPrefix={TAB_IDS} value={tab}>
        <BankSummary enabled={canRead} filters={filters} />
        <ServerTableBody
          query={query}
          canRead={canRead}
          columns={moneyTableColumns(columns, { transactionAt: "date", content: "note" })}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(BANK_TRANSACTION_ROUTES.detail(row.id))}
          noun="giao dịch"
          errorCopy={BANK_TRANSACTION_COPY}
          hasFilters={hasFilters}
          onClearFilters={clearAll}
          // BE trước PR #497 bỏ qua `amount`: giữ đúng số tiền trên trang (BE mới đã lọc → không bớt dòng nào)
          rowFilter={{
            active: !!amountQuery,
            match: (row) => row.amount === Number(amountQuery),
          }}
          empty={{
            icon: <ArrowLeftRight className="size-8" />,
            title: review ? L.emptyReviewTitle : L.emptyAllTitle,
            description: review ? L.emptyReviewDescription : L.emptyAllDescription,
          }}
          pageSize={paged.pageSize}
          onPageChange={paged.goToPage}
          onPageSizeChange={paged.changePageSize}
          stickyHeader
          emptyInTable
        />
      </PageTabPanel>
      {assigning && <AssignDialog transaction={assigning} onClose={() => setAssigning(null)} />}
    </div>
  );
}

/**
 * Giao dịch ngân hàng SePay (phần C): hàng chờ Kế toán gán vào đợt hoặc bỏ qua (tab có số đếm); tab Tất cả để tra cứu.
 * Lọc theo ngày ngân hàng ghi ở header cột "Thời điểm" (BE `from` / `to`) và đúng số tiền ở header cột "Số tiền" (BE
 * `amount`, bo-25). `?status=<enum BE>` (link "Việc của bạn", §E2) gửi đúng trạng thái đó.
 */
export function BankTransactionList() {
  return (
    <PermissionBoundary permissions={[BANK_TRANSACTION_PERMISSIONS.viewPage]} variant="list">
      <BankTransactionListContent />
    </PermissionBoundary>
  );
}
