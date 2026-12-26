"use client";

import { useState } from "react";
import { Truck } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { CUSTOMER_FAULT_FEE_LABELS as L, PAGE_SIZE, REDELIVERY_FEE_PERMISSIONS } from "@/constants";
import { textIncludes } from "@/lib/text-match";
import { useCan } from "@/lib/auth/components/Can";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { pendingRedeliveryFees } from "../../fee-entry-schemas";
import { useEnterRedeliveryFee, useRedeliveryFeesPending } from "../../fee-entry-queries";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import { FeeAmountDialog } from "./FeeAmountDialog";
import { redeliveryFeeColumns } from "./fee-entry-columns";

import type { PendingRedeliveryFee } from "../../fee-entry-schemas";

const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-10 whitespace-normal";
const R = L.redelivery;

/**
 * "Phí giao lại chờ nhập" (HOP-DONG-API-L6 §D): quyết định giao lại do lỗi khách mà Kế toán chưa nhập phí, cũ nhất trước.
 * Kế toán nhập một lần (0 được, chưa thuế); nút chỉ hiện với `sales-redelivery-fees:CREATE`. Tìm lọc ở FE trên các dòng
 * đã tải (BE không có tham số tìm). UI-only — Backend phải re-check.
 */
export function RedeliveryFeeList() {
  return (
    <OrderPermissionGate permissions={[REDELIVERY_FEE_PERMISSIONS.read]} variant="list">
      <RedeliveryFeeListContent />
    </OrderPermissionGate>
  );
}

function RedeliveryFeeListContent() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [entering, setEntering] = useState<PendingRedeliveryFee | null>(null);
  const canEnter = useCan(REDELIVERY_FEE_PERMISSIONS.create);
  const query = useRedeliveryFeesPending(L.limit);
  const mutation = useEnterRedeliveryFee();
  const all = pendingRedeliveryFees(query.data ?? []);
  const rows = q.trim()
    ? all.filter(({ failure }) =>
        [
          failure.orderNumber,
          failure.customerName,
          failure.customerCode,
          failure.shipmentCode,
        ].some((text) => textIncludes(text, q)),
      )
    : all;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{R.title}</h1>
      {/* Search only, no filter or column control: the summary bar (and its "Đặt lại") shows only once there is a search. */}
      <ListToolbar
        search={q}
        onSearchChange={(next) => void setQ(next || null)}
        searchPlaceholder={R.search}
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
            columns={redeliveryFeeColumns(canEnter ? setEntering : null)}
            data={rows}
            rowKey={(row) => row.decision.decisionId}
            // Nothing waiting, or nothing matching: the message sits in the table, headers stay (backoffice-erp-ui A7).
            emptyState={
              all.length === 0 ? (
                <EmptyState
                  icon={<Truck className="size-8" />}
                  title={R.empty.title}
                  description={R.empty.description}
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
          key={entering.decision.decisionId}
          open
          title={R.dialogTitle(entering.failure.orderNumber)}
          orderId={entering.failure.orderId}
          isPending={mutation.isPending}
          onClose={() => setEntering(null)}
          submit={(amount, idempotencyKey) =>
            mutation.mutateAsync({
              orderId: entering.failure.orderId,
              caseId: entering.failure.caseId,
              decisionId: entering.decision.decisionId,
              amount,
              version: entering.failure.version ?? null,
              idempotencyKey,
            })
          }
        />
      )}
    </div>
  );
}
