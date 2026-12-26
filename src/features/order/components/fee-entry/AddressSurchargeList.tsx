"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import {
  ADDRESS_CHANGE_FEE_PERMISSIONS,
  CUSTOMER_FAULT_FEE_LABELS as L,
  PAGE_SIZE,
} from "@/constants";
import { textIncludes } from "@/lib/text-match";
import { useCan } from "@/lib/auth/components/Can";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { surchargeAddressLine } from "../../fee-entry-schemas";
import { useAddressSurchargesPending, useEnterAddressSurcharge } from "../../fee-entry-queries";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import { FeeAmountDialog } from "./FeeAmountDialog";
import { addressSurchargeColumns } from "./fee-entry-columns";

import type { SurchargeView } from "../../fee-entry-schemas";

const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-10 whitespace-normal";
const A = L.address;

/**
 * "Phụ phí đổi địa chỉ chờ nhập" (HOP-DONG-API-L6 §E): lần đổi địa chỉ sau khi ký chờ Kế toán nhập phụ phí, cũ nhất
 * trước. Nhập một lần (0 được, chưa thuế); nút chỉ hiện với `sales-address-change-fees:CREATE`. UI-only — BE re-check.
 */
export function AddressSurchargeList() {
  return (
    <OrderPermissionGate permissions={[ADDRESS_CHANGE_FEE_PERMISSIONS.read]} variant="list">
      <AddressSurchargeListContent />
    </OrderPermissionGate>
  );
}

function AddressSurchargeListContent() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [entering, setEntering] = useState<SurchargeView | null>(null);
  const canEnter = useCan(ADDRESS_CHANGE_FEE_PERMISSIONS.create);
  const query = useAddressSurchargesPending(L.limit);
  const mutation = useEnterAddressSurcharge();
  const all = (query.data ?? []).filter((row) => row.pending);
  const rows = q.trim()
    ? all.filter((row) =>
        [row.orderNumber, row.note, surchargeAddressLine(row.next)].some((text) =>
          textIncludes(text, q),
        ),
      )
    : all;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{A.title}</h1>
      {/* Search only, no filter or column control: the summary bar (and its "Đặt lại") shows only once there is a search. */}
      <ListToolbar
        search={q}
        onSearchChange={(next) => void setQ(next || null)}
        searchPlaceholder={A.search}
        summaryItems={[
          {
            label: L.searchChip,
            value: q,
            active: q.trim() !== "",
            onClear: () => void setQ(null),
          },
        ].filter((item) => item.active)}
        onResetAll={() => void setQ(null)}
        resetDisabled={q.trim() === ""}
      />
      {query.isError ? (
        <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <OrderTableSkeleton />
      ) : (
        <>
          <RefetchBar active={query.isFetching} label="Đang tải lại danh sách" />
          <DataTable
            stickyHeader
            columns={addressSurchargeColumns(canEnter ? setEntering : null)}
            data={rows}
            rowKey={(row) => row.changeId}
            // Nothing waiting, or nothing matching: the message sits in the table, headers stay (backoffice-erp-ui A7).
            emptyState={
              all.length === 0 ? (
                <EmptyState
                  icon={<MapPin className="size-8" />}
                  title={A.empty.title}
                  description={A.empty.description}
                  className={IN_TABLE_EMPTY}
                />
              ) : (
                <FilteredEmpty description={L.noMatch} onClear={() => void setQ(null)} />
              )
            }
            caption={q.trim() ? L.filteredCaption(rows.length, all.length) : L.caption(all.length)}
            pageSize={PAGE_SIZE.md}
          />
        </>
      )}
      {entering && (
        <FeeAmountDialog
          key={entering.changeId}
          open
          title={A.dialogTitle(entering.orderNumber ?? "")}
          orderId={entering.orderId}
          isPending={mutation.isPending}
          onClose={() => setEntering(null)}
          submit={(amount, idempotencyKey) =>
            mutation.mutateAsync({
              orderId: entering.orderId,
              changeId: entering.changeId,
              amount,
              idempotencyKey,
            })
          }
        />
      )}
    </div>
  );
}
