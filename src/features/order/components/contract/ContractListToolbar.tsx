"use client";

import { SALES_CONTRACT_STATUSES, SALES_CONTRACT_STATUS_LABELS } from "@/constants";
import { CONTRACT_TERMS_LABELS } from "@/constants/contract-esign";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { useAssignableSales } from "@/lib/references/sales-agents";
import { formatDate } from "@/lib/format/date";
import { ListToolbar, ToolbarSwitch } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { ContractListFacets } from "./ContractListFacets";

import type { useContractListFilters } from "./contract-list-filters";

const STATUS_OPTIONS = SALES_CONTRACT_STATUSES.map((value) => ({
  value,
  label: SALES_CONTRACT_STATUS_LABELS[value],
}));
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
  return (
    <ListToolbar
      search={values.q}
      onSearchChange={(q) => set({ q })}
      searchPlaceholder="Tìm theo mã hợp đồng, đơn hàng hoặc khách hàng"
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
          <ToolbarSwitch
            label={RESPONSIBLE_TO_ME_LABELS.label}
            checked={filters.responsibleToMe}
            onCheckedChange={filters.setResponsibleToMe}
          />
          <Button variant="outline" size="sm" className="h-8 rounded-full" onClick={onToggleStats}>
            {showStats ? "Ẩn thống kê" : "Hiện thống kê"}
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
          label: "Trạng thái",
          value: values.status
            .map(
              (s) =>
                SALES_CONTRACT_STATUS_LABELS[s as keyof typeof SALES_CONTRACT_STATUS_LABELS] ??
                "Không rõ",
            )
            .join(", "),
          active: !!values.status.length,
          onClear: () => set({ status: [] }),
        },
        { label: "Tìm kiếm", value: values.q, active: !!values.q, onClear: () => set({ q: "" }) },
        {
          label: "Sale phụ trách",
          value: sales.options?.find((s) => s.userId === values.salesOwnerId)?.name ?? "Đang lọc",
          active: !!values.salesOwnerId,
          onClear: () => set({ salesOwnerId: "" }),
        },
        {
          label: "Của tôi",
          value: "Có",
          active: values.mine,
          onClear: () => set({ mine: false }),
        },
        {
          label: "Hạn ký",
          value: values.signByBefore ? `trước ${formatDate(values.signByBefore)}` : "",
          active: !!values.signByBefore,
          onClear: () => set({ signByBefore: "" }),
        },
        {
          label: "Điều khoản",
          // Link từ "Việc của bạn" có thể lọc `termsReview=REJECTED` (nháp bị trả lại) — nói đúng giá trị đang lọc
          value:
            CONTRACT_TERMS_LABELS[values.termsReview as keyof typeof CONTRACT_TERMS_LABELS] ??
            values.termsReview,
          active: !!values.termsReview,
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
