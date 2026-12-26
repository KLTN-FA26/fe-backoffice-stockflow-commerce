"use client";

import { SALES_CONTRACT_STATUSES, SALES_CONTRACT_STATUS_LABELS } from "@/constants";
import { CONTRACT_TERMS_LABELS } from "@/constants/contract-esign";
import { CONTRACT_LIST_LABELS as L } from "@/constants/labels-contract-list";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { useAssignableSales } from "@/lib/references/sales-agents";
import { formatDate } from "@/lib/format/date";
import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { ContractListFacets } from "./ContractListFacets";
import { ContractStatusTabs } from "./ContractStatusTabs";

import type { useContractListFilters } from "./contract-list-filters";

const STATUS_OPTIONS = SALES_CONTRACT_STATUSES.map((value) => ({
  value,
  label: SALES_CONTRACT_STATUS_LABELS[value],
}));

const F = L.filters;

export function ContractListToolbar({
  filters,
  showStats,
  onToggleStats,
}: {
  filters: ReturnType<typeof useContractListFilters>;
  showStats: boolean;
  onToggleStats: () => void;
}) {
  const { values, set } = filters;
  const sales = useAssignableSales(true);
  // The lit tab already says what it filters: no chip repeating it
  const custom = filters.tab === null;
  return (
    <ListToolbar
      search={values.q}
      onSearchChange={(q) => set({ q })}
      searchPlaceholder={L.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={values.status}
      onToggleStatus={(status) =>
        set({
          status: values.status.includes(status)
            ? values.status.filter((s) => s !== status)
            : [...values.status, status],
        })
      }
      onClearStatuses={() => set({ status: [] })}
      hasStatusFilter={!!values.status.length}
      controlsIn="summary"
      // Nút thống kê nằm ở hàng cấu hình cạnh "Bộ lọc" — hàng tìm chỉ còn ô tìm (backoffice-erp-ui A2)
      tools={
        <>
          <ContractStatusTabs filters={filters} />
          <ResponsibleToMeSwitch
            checked={filters.responsibleToMe}
            onCheckedChange={filters.setResponsibleToMe}
          />
          <Button variant="outline" size="sm" className="h-8 rounded-full" onClick={onToggleStats}>
            {showStats ? L.stats.hide : L.stats.show}
          </Button>
        </>
      }
      filterPanel={<ContractListFacets filters={filters} sales={sales} />}
      hasPanelFilter={
        !!values.salesOwnerId || values.mine || !!values.signByBefore || !!values.termsReview
      }
      onClearPanelFilters={() =>
        set({ salesOwnerId: "", mine: false, signByBefore: "", termsReview: "" })
      }
      summaryItems={[
        {
          label: F.status,
          value: values.status
            .map(
              (s) =>
                SALES_CONTRACT_STATUS_LABELS[s as keyof typeof SALES_CONTRACT_STATUS_LABELS] ??
                F.unknownStatus,
            )
            .join(", "),
          active: custom && !!values.status.length,
          onClear: () => set({ status: [] }),
        },
        { label: F.search, value: values.q, active: !!values.q, onClear: () => set({ q: "" }) },
        {
          label: F.owner,
          value: values.mine
            ? F.ownerMe
            : (sales.options?.find((s) => s.userId === values.salesOwnerId)?.name ??
              F.ownerUnknown),
          active: values.mine || !!values.salesOwnerId,
          onClear: () => set({ salesOwnerId: "", mine: false }),
        },
        {
          label: F.signBy,
          value: values.signByBefore ? F.before(formatDate(values.signByBefore)) : "",
          active: custom && !!values.signByBefore,
          onClear: () => set({ signByBefore: "" }),
        },
        {
          label: F.terms,
          // Link từ "Việc của bạn" có thể lọc `termsReview=REJECTED` (nháp bị trả lại) — nói đúng giá trị đang lọc
          value:
            CONTRACT_TERMS_LABELS[values.termsReview as keyof typeof CONTRACT_TERMS_LABELS] ??
            values.termsReview,
          active: custom && !!values.termsReview,
          onClear: () => set({ termsReview: "" }),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Mặc định của hồ sơ không phải bộ lọc; bỏ chip = về mặc định
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        // Chỉ chip của nhóm đang bật (data-table-mode-a §3)
      ].filter((item) => item.active)}
      onResetAll={filters.reset}
      resetDisabled={!filters.hasFilters}
    />
  );
}
