"use client";

import { PROGRESS_LOAD_ERROR_COPY, PROGRESS_STEP_LABELS } from "@/constants/labels-progress";
import { ORDER_PROGRESS_STEPS } from "@/constants/quote-costing";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProgressStepsSkeleton } from "@/components/shared/ProgressSteps";

import { useOrderProgress } from "../../order-progress-queries";
import { OrderProgressBatchPanel } from "./OrderProgressBatchPanel";

/**
 * Tab "Tiến độ" của chi tiết đơn (BE `GET /fulfillment/orders/{orderId}/progress`, kế hoạch báo giá 8.2; khảo sát F8): mười
 * bước theo từng đợt giao, chỉ đọc, cho mọi người mở được đơn. Chỗ ghép chỉ hiện tab khi có `sales-orders:READ` — Backend
 * phải re-check (BE 403 / 404 hiện qua trạng thái lỗi).
 */
export function OrderProgressTab({ orderId }: { orderId: string }) {
  const query = useOrderProgress(orderId);
  if (query.isPending) return <ProgressStepsSkeleton count={ORDER_PROGRESS_STEPS.length} />;
  if (query.isError)
    return (
      <LoadErrorState
        inline
        error={query.error}
        copy={PROGRESS_LOAD_ERROR_COPY}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.data.batches.length === 0) return <EmptyState title={PROGRESS_STEP_LABELS.empty} />;
  return (
    <>
      {query.data.batches.map((batch) => (
        <OrderProgressBatchPanel key={batch.batchId ?? `seq-${batch.seq}`} batch={batch} />
      ))}
    </>
  );
}
