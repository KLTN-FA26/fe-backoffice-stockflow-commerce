"use client";

import { Undo2 } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { ORDER_PERMISSIONS, PAGE_SIZE, REDELIVERY_REFUND_LABELS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { useRedeliveryRefundsOwed } from "../../delivery-failure-queries";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import { REDELIVERY_REFUND_COLUMNS } from "./refund-columns";

const L = REDELIVERY_REFUND_LABELS;
/**
 * "Phí giao lại phải hoàn tay" (D58 §2.L): ca có `redeliveryFeeRefundOwed > 0`, mới nhất trước (BE `refunds-owed`). Chỉ
 * đọc — BE chưa có lệnh ghi "đã hoàn" nên KHÔNG có nút "Đánh dấu đã hoàn". Ô tìm lọc ở FE trên các ca đã tải (BE không có
 * tham số tìm), từ khoá trên URL. UI-only — Backend phải re-check (`sales-orders:READ`).
 */
export function RedeliveryRefundList() {
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.read]} variant="list">
      <RedeliveryRefundListContent />
    </OrderPermissionGate>
  );
}

function RedeliveryRefundListContent() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const query = useRedeliveryRefundsOwed(L.limit);
  const all = query.data ?? [];
  const rows = q.trim()
    ? all.filter((row) =>
        [row.orderNumber, row.customerName, row.customerCode, row.receiptNumber].some((text) =>
          textIncludes(text, q),
        ),
      )
    : all;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      <ListToolbar
        controlsIn="summary"
        search={q}
        onSearchChange={(next) => void setQ(next || null)}
        searchPlaceholder={L.search}
        note={L.note}
        summaryItems={[
          {
            label: L.searchChip,
            value: q,
            active: q.trim() !== "",
            onClear: () => void setQ(null),
          },
        ]}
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
            columns={REDELIVERY_REFUND_COLUMNS}
            data={rows}
            rowKey={(row) => row.caseId}
            emptyState={
              all.length > 0 ? (
                <FilteredEmpty description={L.noMatch} onClear={() => void setQ(null)} />
              ) : (
                <EmptyState
                  icon={<Undo2 className="size-8" />}
                  title={L.empty.title}
                  description={L.empty.description}
                />
              )
            }
            caption={q.trim() ? L.filteredCaption(rows.length, all.length) : L.caption(all.length)}
            pageSize={PAGE_SIZE.md}
          />
        </>
      )}
    </div>
  );
}
