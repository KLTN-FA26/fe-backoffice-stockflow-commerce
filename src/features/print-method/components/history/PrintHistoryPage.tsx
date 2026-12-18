"use client";

import { History, X } from "lucide-react";

import {
  PRINT_HISTORY_LABELS as H,
  PRINT_LAYOUT_LABELS,
  PRINT_METHOD_PERMISSIONS,
  PRINT_RULE_TIER_LABELS,
  PRINT_RULE_TIERS,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { usePrintHistory } from "@/features/print-method/history";
import { changeSetStarts } from "@/features/print-method/history-selectors";
import { printMethodActions } from "@/features/print-method/lifecycle";
import { usePrintMethods, usePrintProductTypes } from "@/features/print-method/queries";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { Badge } from "@/components/ui/badge";

import { historyColumns } from "./history-columns";
import { useHistoryFilters } from "./useHistoryFilters";

const FILTER_TEXT = { searchPlaceholder: H.filterSearch, emptyLabel: H.filterEmpty };

/** Viên lọc chỉ mở bằng link (loại sản phẩm, kiểu vùng in, quy cách) — có X để bỏ. */
function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <Badge variant="outline" className="bg-bg-subtle gap-1">
      {label}
      <button
        type="button"
        aria-label={`Bỏ lọc ${label}`}
        onClick={onClear}
        className="hover:text-ink-primary"
      >
        <X className="size-3" aria-hidden />
      </button>
    </Badge>
  );
}

function PrintHistoryContent() {
  const actions = printMethodActions(usePermissionChecker());
  const filters = useHistoryFilters();
  const { state, set } = filters;
  const query = usePrintHistory(filters.params, actions.read);
  const methods = usePrintMethods({}, { enabled: actions.read }).data ?? [];
  const types = usePrintProductTypes({ enabled: actions.read }).data ?? [];
  const rows = query.data?.items ?? [];
  const typeCode = types.find((type) => type.id === state.type)?.code ?? H.none;
  const variantSku = rows.find((row) => row.variantId === state.variant)?.variantSku;

  const columns = withHeaderFilters(historyColumns(changeSetStarts(rows)), {
    tier: (
      <HeaderOptionFilter
        label={H.colTier}
        value={state.tier}
        options={PRINT_RULE_TIERS.map((tier) => ({
          value: tier,
          label: PRINT_RULE_TIER_LABELS[tier] ?? tier,
        }))}
        onChange={(next) => set("tier", next)}
        {...FILTER_TEXT}
      />
    ),
    target: (
      <HeaderOptionFilter
        label={H.colTarget}
        value={state.method}
        options={methods.map((method) => ({
          value: method.id,
          label: `${method.name} · ${method.code}`,
        }))}
        onChange={(next) => set("method", next)}
        {...FILTER_TEXT}
      />
    ),
  });

  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{H.listTitle}</h1>
      {(state.type || state.layout || state.variant) && (
        <div className="flex flex-wrap items-center gap-2">
          {state.type && <FilterChip label={typeCode} onClear={() => set("type", null)} />}
          {state.layout && (
            <FilterChip
              label={PRINT_LAYOUT_LABELS[state.layout] ?? state.layout}
              onClear={() => set("layout", null)}
            />
          )}
          {state.variant && (
            <FilterChip
              label={variantSku ? H.variantFilter(variantSku) : H.variantFilterUnknown}
              onClear={() => set("variant", null)}
            />
          )}
        </div>
      )}
      <ServerTableBody
        query={query}
        canRead={actions.read}
        columns={columns}
        rowKey={(row) => row.id}
        noun={H.noun}
        errorCopy={H.errorCopy}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.reset}
        empty={{
          icon: <History className="size-5" />,
          title: H.emptyTitle,
          description: H.emptyDescription,
        }}
        pageSize={filters.pageSize}
        onPageChange={filters.setPage}
        onPageSizeChange={filters.setSize}
        emptyInTable
        stickyHeader
      />
      {(query.data?.totalPages ?? 0) > 1 && (
        <p className="text-ink-tertiary text-xs">{H.pageScope}</p>
      )}
    </div>
  );
}

/**
 * Lịch sử cấu hình in (FE-02 §B4): ai sửa, lúc nào, cấp nào, trước / sau, lý do — gom theo lần lưu (`changeSetId`). Xem
 * cần `product-print-methods:VIEW_PAGE` + READ; chỉ đọc.
 */
export function PrintHistoryPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <PrintHistoryContent />
    </PermissionBoundary>
  );
}
