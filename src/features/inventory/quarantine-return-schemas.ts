import { z } from "zod";

import { QUARANTINE_RETURN_CARTON_STATES } from "@/constants/labels-quarantine-returns";

/**
 * BE `ReturnOriginResponse` (WF-05, docs 20 §4.4, 17 §4.15): phiếu nhập hàng hoàn mà thùng hoàn về — BE đọc từ sổ kho của
 * chính thùng, không suy theo SKU. Mọi trường trừ `returnReceiptId` có thể null khi module kia không trả lời.
 */
export const returnOriginDto = z.object({
  returnReceiptId: z.string(),
  returnReceiptNumber: z.string().nullish(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  shipmentId: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  returnRequestId: z.string().nullish(),
  rmaNumber: z.string().nullish(),
  deliveryFailureCaseId: z.string().nullish(),
  deliveryFailureCaseStatus: z.string().nullish(),
  receivedAt: z.string().nullish(),
});

/**
 * BE `QuarantinedReturnResponse` (`GET /inventory/stock-packages/quarantine-returns`): một phiếu nhập hàng hoàn đã xác
 * nhận còn thùng trong khu cách ly, và các thùng đó. Một thùng chỉ ở một phiếu (lần vào cách ly hiện tại của nó).
 */
export const quarantinedReturnDto = z.object({
  origin: returnOriginDto,
  warehouseId: z.string().nullish(),
  warehouseCode: z.string().nullish(),
  cartons: z.array(
    z.object({
      lpn: z.string(),
      sku: z.string(),
      lotNumber: z.string().nullish(),
      quantity: z.number().int(),
      locationCode: z.string(),
      state: z.enum(QUARANTINE_RETURN_CARTON_STATES),
      putawayTaskId: z.string().nullish(),
    }),
  ),
});

export const quarantinedReturnListDto = z.array(quarantinedReturnDto);

export type ReturnOrigin = z.infer<typeof returnOriginDto>;
export type QuarantinedReturn = z.infer<typeof quarantinedReturnDto>;
export type QuarantinedReturnCarton = QuarantinedReturn["cartons"][number];
export type QuarantinedReturnCartonState = QuarantinedReturnCarton["state"];
