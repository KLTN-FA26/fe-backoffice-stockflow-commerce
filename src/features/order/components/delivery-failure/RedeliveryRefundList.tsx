"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import {
  ORDER_PERMISSIONS,
  PAGE_SIZE,
  PAYMENT_REFUND_PERMISSIONS,
  REDELIVERY_REFUND_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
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

import { RecordFeeRefundDialog } from "./RecordFeeRefundDialog";
import { redeliveryRefundColumns } from "./refund-columns";

import type { ReactNode } from "react";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = REDELIVERY_REFUND_LABELS;

interface RedeliveryRefundListProps {
  /** The bank account of an order's customer: another module holds it, so the page hands it in. */
  bankAccount?: (orderId: string) => ReactNode;
}

/**
 * "Phí giao lại phải hoàn" (D58 §2.L): ca có `redeliveryFeeRefundOwed > 0`, mới nhất trước (BE `refunds-owed`). "Ghi đã
 * hoàn" chỉ hiện với `payment-refunds:CREATE`; ghi xong ca rời danh sách. Ô tìm lọc ở FE trên các ca đã tải (BE không có
 * tham số tìm), từ khoá trên URL. UI-only — Backend phải re-check (`payment-refunds:READ` / `:CREATE`).
 */
export function RedeliveryRefundList(props: RedeliveryRefundListProps) {
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.read]} variant="list">
      <RedeliveryRefundListContent {...props} />
    </OrderPermissionGate>
  );
}

function RedeliveryRefundListContent({ bankAccount }: RedeliveryRefundListProps) {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [recording, setRecording] = useState<DeliveryFailureCase | null>(null);
  const canRecord = useCan(PAYMENT_REFUND_PERMISSIONS.create);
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
            columns={redeliveryRefundColumns(canRecord ? setRecording : null)}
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
      {recording && (
        <RecordFeeRefundDialog
          key={recording.caseId}
          owed={recording}
          bankAccount={bankAccount?.(recording.orderId)}
          onClose={() => setRecording(null)}
        />
      )}
    </div>
  );
}
