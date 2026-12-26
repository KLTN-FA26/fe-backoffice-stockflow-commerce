"use client";

import { CUSTOMER_STATUS_BY_API } from "@/constants";

import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";

import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";

import { looksAfterCustomers, useWorkProfile } from "@/components/backoffice/work-profiles";
import { ListToolbar, ToolbarSwitch } from "@/components/shared/ListToolbar";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { CUSTOMER_SCOPE_LABELS } from "./copy";
import { ownerFilterOptions } from "./customer-header-filters";
import { CUSTOMER_COLUMN_LABELS, CUSTOMER_COLUMNS, STATUS_OPTIONS } from "./list-columns";
import {
  OWNER_FILTER_COVERED,
  OWNER_FILTER_MINE,
  OWNER_FILTER_NEEDS,
} from "./useCustomerListFilters";

import type { CustomerApiStatus } from "@/constants";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { SalesOption } from "@/lib/references/sales-workload";
import type { CustomerColumn } from "./list-columns";
import type { CustomerListFilters } from "./useCustomerListFilters";

/** "Khách của tôi" / "Đang lo thay" / "Tất cả" (§E4): `responsibleToMe` / `coveredByMe` / không lọc. */
const SCOPE_VALUES = [OWNER_FILTER_MINE, OWNER_FILTER_COVERED, ""] as const;
const SCOPE_OPTIONS = [
  { value: OWNER_FILTER_MINE, label: CUSTOMER_SCOPE_LABELS.responsible },
  { value: OWNER_FILTER_COVERED, label: CUSTOMER_SCOPE_LABELS.covered },
  { value: "", label: CUSTOMER_SCOPE_LABELS.all },
] as const;

/** Tóm tắt lọc cột đang bật, vd `Khách hàng “An”, Email “@abc”`. */
function columnSearchSummary(filters: CustomerListFilters): string {
  const f = filters.columnFilters;
  const parts = [
    f.custName && `Khách hàng “${f.custName}”`,
    f.custTaxCode && `MST “${f.custTaxCode}”`,
    f.custEmail && `Email “${f.custEmail}”`,
    f.custPhone && `Điện thoại “${f.custPhone}”`,
    (f.custCreatedFrom || f.custCreatedTo) &&
      `Ngày tạo ${f.custCreatedFrom || "…"} – ${f.custCreatedTo || "…"}`,
  ].filter(Boolean);
  return parts.join(", ") || "Chưa dùng";
}

/**
 * Thanh tìm + cấu hình kiểu Vercel (backoffice-erp-ui §2–3): hàng tìm chỉ có ô tìm; nút "Lọc trạng thái" + "Ẩn hiện cột"
 * nằm đầu thanh cấu hình. BE nhận MỘT trạng thái → tick là chọn một, tick lại = "Tất cả".
 */
export function CustomerListToolbar({
  filters,
  columns,
  unavailable = [],
  owners,
  taxCodeFlag = false,
}: {
  filters: CustomerListFilters;
  columns: ColumnVisibility<CustomerColumn>;
  /** Cột phụ không có dữ liệu (bo-29: không quyền / BE chưa có) — không liệt kê trong popover ẩn / hiện cột. */
  unavailable?: readonly CustomerColumn[];
  /** Có khi người dùng đọc được Sale phụ trách: công tắc "Khách của tôi" / "Cần giao người phụ trách" (BR-S11). */
  owners?: { sales: readonly SalesOption[] };
  /** D41: BE gửi cờ `taxCodeMissing` → công tắc "Thiếu MST". */
  taxCodeFlag?: boolean;
}) {
  const { status, owner } = filters;
  const { profile } = useWorkProfile();
  // Only Sales staff look after customers; for anyone else the choice shows while a link has it on, to go back to all
  const showScope =
    looksAfterCustomers(profile) || owner === OWNER_FILTER_MINE || owner === OWNER_FILTER_COVERED;
  const ownerLabel = ownerFilterOptions(owners?.sales ?? []).find((o) => o.value === owner)?.label;
  const q = filters.filters.q;
  const shown = CUSTOMER_COLUMNS.filter((c) => !unavailable.includes(c));
  return (
    <ListToolbar<CustomerApiStatus, never, CustomerColumn>
      {...columnToolbarProps(columns, CUSTOMER_COLUMN_LABELS, shown)}
      controlsIn="summary"
      tools={
        <>
          {/* K-1: phạm vi theo khách người xem phụ trách / lo thay — BE lọc theo người gọi, UI-only */}
          {showScope && (
            <SegmentedControl
              pill
              label={CUSTOMER_SCOPE_LABELS.group}
              value={SCOPE_VALUES.find((value) => value === owner) ?? undefined}
              onChange={(value) => filters.setOwner(value)}
              options={SCOPE_OPTIONS}
            />
          )}
          {owners && (
            <ToolbarSwitch
              label={SALES_OWNER_LABELS.list.needsAssignment}
              checked={owner === OWNER_FILTER_NEEDS}
              onCheckedChange={(on) => filters.setOwner(on ? OWNER_FILTER_NEEDS : "")}
            />
          )}
          {taxCodeFlag && (
            <ToolbarSwitch
              label={SALES_OWNER_LABELS.list.taxCodeMissing}
              checked={filters.taxCodeMissing}
              onCheckedChange={filters.setTaxCodeMissing}
            />
          )}
        </>
      }
      search={q}
      onSearchChange={(value) => void filters.filters.setQ(value)}
      searchPlaceholder="Tìm theo tên, email, SĐT (+84…) hoặc MST"
      statusOptions={STATUS_OPTIONS}
      // Trạng thái đã lọc được trên header cột → không thêm nút chọn nhanh
      statusInHeader
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => filters.setStatus(status === value ? null : value)}
      onClearStatuses={() => filters.setStatus(null)}
      hasStatusFilter={!!status}
      summaryItems={[
        {
          label: "Tìm kiếm chính",
          value: q.trim() ? `“${q}”` : "Chưa dùng",
          active: q.trim() !== "",
          onClear: () => void filters.filters.setQ(""),
        },
        {
          label: "Tìm trong cột",
          value: columnSearchSummary(filters),
          active: filters.hasColumnFilters,
          onClear: () =>
            filters.setColumnFilter({
              custName: "",
              custTaxCode: "",
              custEmail: "",
              custPhone: "",
              custCreatedFrom: "",
              custCreatedTo: "",
            }),
        },
        {
          label: "Trạng thái",
          value: status ? (STATUS_LABEL_VI[CUSTOMER_STATUS_BY_API[status]] ?? status) : "Tất cả",
          active: !!status,
          onClear: () => filters.setStatus(null),
        },
        ...(filters.taxCodeMissing
          ? [
              {
                label: SALES_OWNER_LABELS.list.taxCodeMissing,
                value: SALES_OWNER_LABELS.list.taxCodeMissingHint,
                active: true,
                onClear: () => filters.setTaxCodeMissing(false),
              },
            ]
          : []),
        // Phạm vi "Khách của tôi" / "Đang lo thay" đã hiện ở ô chọn phạm vi → chỉ chip cho lọc theo Sale / trạng thái giao
        ...(owner && !SCOPE_VALUES.some((value) => value === owner)
          ? [
              {
                label: SALES_OWNER_LABELS.list.bySales,
                value: ownerLabel ?? "Đang lọc",
                active: true,
                onClear: () => filters.setOwner(""),
              },
            ]
          : []),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !filters.filters.sort && !columns.hasColumnConfig}
    />
  );
}
