"use client";

import { LOAD_ESTIMATE_LABELS } from "@/constants";
import { LOAD_ESTIMATE_SCOPE_LABELS } from "@/constants/labels-order";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { FillLinesPicker } from "../create/FillLinesPicker";

import { ESTIMATE_MODE_OPTIONS, EstimateControls } from "./EstimateControls";
import { EstimateResult } from "./EstimateResult";
import { EstimateScopeField } from "./EstimateScopeField";
import { PackagingMissingLinks } from "./PackagingMissingLinks";
import { useEstimatePanel } from "./useEstimatePanel";

import type { EstimateOrderLine } from "./useEstimatePanel";

export type { EstimateOrderLine } from "./useEstimatePanel";

interface EstimatePanelProps {
  orderId: string;
  /** Dòng của đơn: ô "Hàng chèn" khi chọn "Ưu tiên + hàng chèn" (RTM-LPGROUP), mặc định là hàng chính. */
  lines: readonly EstimateOrderLine[];
  /** Kho đang chọn trong hộp thoại release (đơn CONFIRMED); null với đơn đã release. */
  warehouseId: string | null;
  released: boolean;
  /** `fulfillment-load-estimates:CREATE` — tính ước tính mới. UI-only: Backend phải re-check. */
  canCreate: boolean;
  /** `fulfillment-load-estimates:READ` — xem ước tính hiện hành. */
  canRead: boolean;
  /** `sales-order-delivery-batches:READ` — chọn "Đợt N" (HOP-DONG-API-2 §C4, E-BO10). */
  canReadBatches: boolean;
}

/**
 * Thân ngăn kéo ước tính: nạp ước tính hiện hành (GET) trước nếu có quyền đọc; có quyền tạo thì hiện ô chọn loại xe /
 * cách chọn xe (và ô "Hàng chèn" theo dòng đơn với "Ưu tiên + hàng chèn") và nút "Ước tính" (POST). Kết quả mới (của
 * phiên này) thay bản hiện hành. Lỗi hiện tại chỗ bằng tiếng Việt. State ở `useEstimatePanel`.
 */
export function EstimatePanel(props: EstimatePanelProps) {
  const L = LOAD_ESTIMATE_LABELS;
  const { canCreate, canRead, lines } = props;
  const {
    current,
    vehicleTypes,
    create,
    selectedIds,
    setSelectedIds,
    mode,
    setMode,
    priorityFill,
    fill,
    error,
    run,
    estimate,
    blockedReason,
    batches,
    batchId,
    setBatchId,
    stale,
  } = useEstimatePanel(props);

  return (
    <div className="space-y-4">
      {batches.data && batches.data.length > 0 && (
        <EstimateScopeField batches={batches.data} value={batchId} onChange={setBatchId} />
      )}
      {batches.isError && (
        <p className="text-ink-tertiary text-xs">{LOAD_ESTIMATE_SCOPE_LABELS.batchesFailed}</p>
      )}
      {stale && (
        <Notice tone="warning">
          {L.orderCard.stale(stale.warehouseCode, formatDate(stale.createdAt))}
        </Notice>
      )}
      {canCreate && (
        <EstimateControls
          vehicleTypes={vehicleTypes.data}
          vehicleTypesState={
            vehicleTypes.isError ? "error" : vehicleTypes.isPending ? "loading" : "ready"
          }
          onRetryVehicleTypes={() => void vehicleTypes.refetch()}
          selectedIds={selectedIds}
          onSelectedChange={setSelectedIds}
          mode={mode}
          onModeChange={setMode}
          modeOptions={ESTIMATE_MODE_OPTIONS}
          onRun={run}
          isPending={create.isPending}
          blockedReason={blockedReason}
          hasResult={estimate !== null}
        />
      )}
      {canCreate && priorityFill && (
        <FillLinesPicker
          idPrefix="estimate"
          options={lines.map((l) => ({
            orderLineId: l.lineId,
            label: L.controls.fillLine(l.sku, l.quantity),
            ariaLabel: L.controls.fillAria(l.sku),
          }))}
          ticked={fill.ids}
          onToggle={fill.toggle}
          emptyText={L.controls.fillEmpty}
        />
      )}
      {error && (
        <div role="alert" className="text-danger text-[0.8125rem]">
          <p>{error.message}</p>
          <PackagingMissingLinks itemIds={error.itemIds} />
        </div>
      )}
      {canRead && current.isPending && !create.data && (
        <Skeleton role="status" aria-label={L.current.loading} className="h-24 w-full" />
      )}
      {canRead && current.isError && !create.data && (
        <p role="alert" className="text-danger text-[0.8125rem]">
          {L.current.loadFailed}{" "}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void current.refetch()}
          >
            {L.current.retry}
          </Button>
        </p>
      )}
      {estimate ? (
        <>
          {estimate.deliveryBatchSeq !== null && (
            <p className="text-ink-primary text-[0.8125rem] font-medium">
              {LOAD_ESTIMATE_SCOPE_LABELS.ofBatch(estimate.deliveryBatchSeq)}
            </p>
          )}
          {estimate.createdAt && (
            <p className="text-ink-tertiary text-xs">
              {L.current.createdAt(formatDateTime(estimate.createdAt))}
            </p>
          )}
          <EstimateResult estimate={estimate} />
        </>
      ) : (
        !current.isPending &&
        !current.isError && <p className="text-ink-tertiary text-[0.8125rem]">{L.current.none}</p>
      )}
    </div>
  );
}
