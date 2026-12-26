"use client";

import { CONTRACT_LIST_LABELS } from "@/constants/labels-contract-list";

import { looksAfterCustomers, useWorkProfile } from "@/components/backoffice/work-profiles";
import { ListFilterColumn } from "@/components/shared/ListToolbar";

import type { SalesOption } from "@/lib/references/sales-workload";
import type { useContractListFilters } from "./contract-list-filters";

const F = CONTRACT_LIST_LABELS.filters;
const MINE = { value: "mine", label: F.ownerMe };
const SOON = [{ value: "soon", label: F.soon }] as const;

/**
 * Các cột của bảng "Bộ lọc" (backoffice-erp-ui A4): Sale phụ trách (chọn một: "Tôi" hoặc một Sale, BE `mine` /
 * `salesOwnerId` loại trừ nhau; "Tôi" chỉ có với người phụ trách khách), Hạn ký (sắp hết hạn). Các hàng chờ là tab trên
 * thanh, "Khách của tôi" là công tắc. Cùng khoá URL như cũ.
 */
export function ContractListFacets({
  filters,
  sales,
}: {
  filters: ReturnType<typeof useContractListFilters>;
  sales: { options: readonly SalesOption[] | null | undefined };
}) {
  const { values, set } = filters;
  const { profile } = useWorkProfile();
  const mine = values.mine || looksAfterCustomers(profile) ? [MINE] : [];
  const salesOptions = (sales.options ?? []).map((s) => ({ value: s.userId, label: s.name }));
  return (
    <>
      <ListFilterColumn
        title={F.owner}
        searchPlaceholder={F.optionSearch}
        emptyText={F.optionEmpty}
        options={[...mine, ...salesOptions]}
        isChecked={(v) => (v === MINE.value ? values.mine : v === values.salesOwnerId)}
        onSelect={(v) =>
          v === MINE.value
            ? set({ mine: !values.mine, salesOwnerId: "" })
            : set({ salesOwnerId: v === values.salesOwnerId ? "" : v, mine: false })
        }
      />
      <ListFilterColumn
        title={F.signBy}
        searchPlaceholder={F.optionSearch}
        emptyText={F.optionEmpty}
        options={SOON}
        isChecked={() => values.signByBefore === filters.soonDate}
        onSelect={() =>
          set({
            signByBefore: values.signByBefore === filters.soonDate ? "" : filters.soonDate,
          })
        }
      />
    </>
  );
}
