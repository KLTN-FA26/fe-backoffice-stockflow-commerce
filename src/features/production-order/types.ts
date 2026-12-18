import type { z } from "zod";
import type { expectedDateInput, productionOrderEditInput } from "./input-schemas";
import type {
  dispatchDto,
  dispatchMessageDto,
  productionOrderCapacityDto,
  productionOrderDto,
  productionOrderHistoryDto,
  productionOrderLineDto,
  productionReceiptRowDto,
  salesOrderBatchesDto,
  salesOrderLinesDto,
} from "./schemas";

export type ProductionOrder = z.infer<typeof productionOrderDto>;
export type ProductionOrderLine = z.infer<typeof productionOrderLineDto>;
export type ProductionOrderHistoryEntry = z.infer<typeof productionOrderHistoryDto>;
export type ProductionOrderCapacity = z.infer<typeof productionOrderCapacityDto>;
export type ProductionOrderStatusValue = ProductionOrder["status"];
export type ProductionOrderDispatch = z.infer<typeof dispatchDto>;
export type DispatchMessage = z.infer<typeof dispatchMessageDto>;
export type SalesOrderBatches = z.infer<typeof salesOrderBatchesDto>;
export type SalesOrderLines = z.infer<typeof salesOrderLinesDto>;
export type ProductionReceiptRow = z.infer<typeof productionReceiptRowDto>;
export type ProductionOrderEditValues = z.infer<typeof productionOrderEditInput>;
export type ExpectedDateValues = z.infer<ReturnType<typeof expectedDateInput>>;

/** Lập từ đợt giao còn thiếu (BR-05): BE tự điền dòng, kho nhận, ngày cần hàng, cờ duyệt mẫu. */
export interface DrawUpInput {
  salesOrderId: string;
  deliveryBatchSeq: number;
  /** HOP-DONG-API 18/12 §8.3: đơn theo phương án bỏ trống khi một xưởng phủ mọi dòng thiếu; đơn khác bắt buộc. */
  producerId?: string;
}

/** Thao tác chỉ cần `version` (gửi cho đơn vị sản xuất). */
export interface VersionInput {
  id: string;
  version: number;
}

/** Huỷ / đóng — lý do bắt buộc, ≤ 500 ký tự. */
export interface ReasonInput extends VersionInput {
  reason: string;
}

/** Đổi ngày dự kiến / bắt đầu sản xuất (ngày tuỳ chọn). */
export interface ExpectedDateInput extends VersionInput {
  expectedCompletionDate: string | null;
}

/** Ghi nhận nhận đơn: ngày bắt buộc + ghi chú tuỳ chọn (docs 17 §4.3 bước 8, chốt lại 2026-11-20). */
export interface AcceptInput extends ExpectedDateInput {
  note?: string | null;
}

/** Body `PUT /production-orders/{id}` (BE `EditProductionOrderRequest`) — `lines` chỉ dòng muốn đổi. */
export interface EditInput extends VersionInput {
  body: {
    producerId: string;
    needByDate: string;
    note?: string;
    sampleApprovalRequired: boolean;
    sampleWaiverReason?: string;
    lines: {
      orderLineId: string;
      cartons: number;
      packingRequirements?: string;
      /** Chỉ gửi khi làm khuôn mới tại đơn vị này; vắng = chuyển khuôn sang (mặc định của BE). */
      plateAction?: "TRANSFER" | "NEW_AT_PRODUCER";
      plateCost?: number;
    }[];
  };
}
