/**
 * Bộ khuôn — DTO parse tại biên API (BE `PlateSetService.PlateSetView`, `SettingView`). BE
 * `default-property-inclusion: non_null`: trường null vắng mặt → `.nullish()`; `history` / `productionOrders` chỉ có ở
 * chi tiết.
 */

import { z } from "zod";

import { PLATE_REUSES } from "@/constants/plate-set";
import {
  PLATE_FEE_STATES,
  PLATE_RETIRED_KINDS,
  PLATE_SET_CAUSES,
  PLATE_SET_CHANGE_ACTIONS,
  PLATE_SET_STATUSES,
} from "@/constants/quote-costing";
import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

/** BE `BigDecimal` tiền: số hoặc chuỗi số → number. */
const money = z.coerce.number();

const skuDto = z.object({ customerSkuId: z.string(), sku: z.string() });

const retiredDto = z.object({
  kind: z.enum(PLATE_RETIRED_KINDS),
  reason: z.string().nullish(),
  by: z.string().nullish(),
  byName: z.string().nullish(),
  at: z.string().nullish(),
});

const historyDto = z.object({
  action: z.enum(PLATE_SET_CHANGE_ACTIONS),
  costBefore: money.nullish(),
  costAfter: money.nullish(),
  holderBefore: z.string().nullish(),
  holderBeforeName: z.string().nullish(),
  holderAfter: z.string().nullish(),
  holderAfterName: z.string().nullish(),
  extendedUntilBefore: z.string().nullish(),
  extendedUntilAfter: z.string().nullish(),
  extendedUnitsBefore: z.number().nullish(),
  extendedUnitsAfter: z.number().nullish(),
  note: z.string().nullish(),
  productionOrderId: z.string().nullish(),
  by: z.string().nullish(),
  byName: z.string().nullish(),
  at: z.string(),
});

const productionOrderUseDto = z.object({
  productionOrderId: z.string(),
  code: z.string(),
  status: z.string(),
  productionStartedAt: z.string().nullish(),
  sku: z.string().nullish(),
  plateSetId: z.string().nullish(),
  unitsPrinted: z.number().nullish(),
});

const baseDto = z.object({
  setId: z.string(),
  cause: z.enum(PLATE_SET_CAUSES),
  status: z.enum(PLATE_SET_STATUSES),
  expired: z.boolean(),
  retiredKind: z.enum(PLATE_RETIRED_KINDS).nullish(),
  missing: z.boolean(),
  fullSetCauses: z.array(z.enum(PLATE_SET_CAUSES)).nullish(),
});

/** BE `PlateSetView`. */
export const plateSetDto = z.object({
  id: z.string(),
  skus: z.array(skuDto),
  methodCode: z.string(),
  plateReuse: z.enum(PLATE_REUSES),
  plateCount: z.number().int(),
  /** Null: chưa có trong bảng giá khuôn (BE tự điền khi có giá), hoặc nhập bù chưa có chi phí. */
  cost: money.nullish(),
  /** Giá một bản lấy từ bảng giá; null khi chưa có giá hoặc chi phí đã sửa tay. */
  unitPrice: money.nullish(),
  cause: z.enum(PLATE_SET_CAUSES),
  companyBorne: z.boolean(),
  status: z.enum(PLATE_SET_STATUSES),
  expired: z.boolean(),
  holderWorkshopId: z.string().nullish(),
  holderWorkshopName: z.string().nullish(),
  holderWarehouseId: z.string().nullish(),
  holderWarehouseName: z.string().nullish(),
  madeOn: z.string().nullish(),
  lastUsedOn: z.string().nullish(),
  unitsPrinted: z.number().default(0),
  keepUntil: z.string().nullish(),
  extendedUntil: z.string().nullish(),
  extendedUnits: z.number().nullish(),
  retired: retiredDto.nullish(),
  feeOrderId: z.string().nullish(),
  feeState: z.enum(PLATE_FEE_STATES),
  borneForQuoteId: z.string().nullish(),
  borneForOrderId: z.string().nullish(),
  basedOnSetId: z.string().nullish(),
  baseSetId: z.string().nullish(),
  originSnapshotId: z.string().nullish(),
  note: z.string().nullish(),
  enteredBy: z.string().nullish(),
  enteredByName: z.string().nullish(),
  enteredAt: z.string().nullish(),
  version: z.number().int(),
  history: z.array(historyDto).nullish(),
  productionOrders: z.array(productionOrderUseDto).nullish(),
  /** Tiền sẽ tính nếu làm lại / làm đủ bộ bây giờ; `unitPrice` null = chưa có trong bảng giá. */
  remakePrice: z
    .object({
      plateCount: z.number().int(),
      unitPrice: omittedOrNull(money),
      amount: omittedOrNull(money),
    })
    .nullish(),
  base: baseDto.nullish(),
  partialSetIds: z.array(z.string()).nullish(),
});

export const plateSetPageDto = bePageSchema(plateSetDto);

/** BE `SettingView`. */
export const plateSettingDto = z.object({
  expiryNoticeDays: z.number().int(),
  version: z.number().int(),
});
