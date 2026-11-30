import { useState } from "react";

import { LOAD_ESTIMATE_LABELS, LOAD_PLAN_SELECTION_MODE } from "@/constants";

import { estimateErrorMessage, packagingMissingItemIds } from "../../estimate-errors";
import {
  useCreateLoadEstimate,
  useCurrentEstimate,
  useEstimateBatches,
  useEstimateVehicleTypes,
  useLoadEstimateOrderState,
} from "../../estimate-queries";
import { CreateEstimateInputSchema } from "../../estimate-schemas";
import { useToggleSet } from "../create/useToggleSet";

import type { SelectionMode } from "./EstimateControls";

/** Một dòng của đơn (đủ để vẽ ô "Hàng chèn"). */
export interface EstimateOrderLine {
  lineId: string;
  sku: string;
  quantity: number;
}

interface EstimatePanelInput {
  orderId: string;
  warehouseId: string | null;
  released: boolean;
  lines: readonly EstimateOrderLine[];
  canCreate: boolean;
  canRead: boolean;
  /** `sales-order-delivery-batches:READ` — đọc được các đợt giao để chọn "Đợt N" (E-BO10); thiếu = chỉ cả đơn. */
  canReadBatches: boolean;
}

/**
 * State của ngăn kéo ước tính: ước tính hiện hành (GET), loại xe, cách chọn xe, dòng tick là hàng chèn (mặc định không
 * dòng nào, RTM-LPGROUP), lỗi, và `run` kiểm zod rồi POST. Chỉ "Ưu tiên + hàng chèn" gửi hàng chèn.
 *
 * Phạm vi (HOP-DONG-API-2 §C4, E-BO10): cả đơn (mặc định) hoặc một đợt giao — ước tính hiện hành, kết quả vừa tính và
 * thông báo ước tính cũ hết hiệu lực vì đổi kho (W-5, BE-1) đều theo phạm vi đang chọn.
 */
export function useEstimatePanel({
  orderId,
  warehouseId,
  released,
  lines,
  canCreate,
  canRead,
  canReadBatches,
}: EstimatePanelInput) {
  const L = LOAD_ESTIMATE_LABELS;
  const [batchId, setBatchId] = useState<string | null>(null);
  const batches = useEstimateBatches(orderId, canReadBatches);
  const current = useCurrentEstimate(orderId, canRead, batchId);
  const orderState = useLoadEstimateOrderState(orderId, canRead, batchId);
  const vehicleTypes = useEstimateVehicleTypes(canCreate);
  const create = useCreateLoadEstimate();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mode, setMode] = useState<SelectionMode>(LOAD_PLAN_SELECTION_MODE.SINGLE_TYPE);
  const fill = useToggleSet();
  const [error, setError] = useState<{ message: string; itemIds: string[] } | null>(null);
  const priorityFill = mode === LOAD_PLAN_SELECTION_MODE.PRIORITY_FILL;

  const run = () => {
    const input = CreateEstimateInputSchema.safeParse({
      orderId,
      warehouseId: released ? null : warehouseId,
      vehicleTypeIds: selectedIds,
      selectionMode: mode,
      fillOrderLineIds: priorityFill
        ? lines.map((l) => l.lineId).filter((id) => fill.ids.has(id))
        : undefined,
      deliveryBatchId: batchId ?? undefined,
    });
    if (!input.success) {
      setError({ message: L.controls.tooManyTypes, itemIds: [] });
      return;
    }
    setError(null);
    create.mutate(input.data, {
      onError: (apiError) =>
        setError({
          message: estimateErrorMessage(apiError),
          itemIds: packagingMissingItemIds(apiError),
        }),
    });
  };

  const created = create.data && create.data.deliveryBatchId === batchId ? create.data : null;

  return {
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
    batches,
    batchId,
    /** Đổi phạm vi: lỗi của phạm vi cũ không còn đúng. */
    setBatchId: (next: string | null) => {
      setBatchId(next);
      setError(null);
    },
    // Kết quả vừa tính chỉ hiện khi đúng phạm vi đang chọn
    estimate: created ?? current.data ?? null,
    /**
     * Ước tính cũ đã hết hiệu lực vì Sale đổi kho xuất (W-5), của đúng phạm vi đang chọn (BE trả theo `deliveryBatchId`):
     * đợt được ước tính ở kho cũ thì nhắc, đợt chưa từng ước tính thì không mượn lời nhắc của cả đơn.
     */
    stale: current.data === null && !created ? (orderState.data?.stale ?? null) : null,
    blockedReason: !released && !warehouseId ? L.selectWarehouseFirst : null,
  };
}
