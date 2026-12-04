/**
 * DTO `GET /reports/warehouse-floor` (BE PR #544). BE bỏ hẳn trường `null` → mọi trường có thể vắng là `.optional()`.
 * Enum BE để dạng chuỗi: BE thêm giá trị mới thì vẫn hiện (nhãn thô) thay vì làm hỏng cả màn.
 * Mỗi thẻ parse riêng ở `api.ts` — một thẻ sai hình dạng chỉ thẻ đó báo lỗi.
 */
import { z } from "zod";

const opt = <T extends z.ZodType>(schema: T) => schema.optional();
const text = z.string();
const int = z.number().int();

export const sectionDto = <T extends z.ZodType>(item: T) =>
  z.object({
    count: int,
    // INFO (không có gì / để biết) · WARN (cần người làm) · CRITICAL (có việc đến hạn hôm nay hoặc trễ)
    severity: text,
    urgent: int,
    items: z.array(item),
  });

export const pickTaskDto = z.object({
  taskId: text,
  taskNumber: text,
  orderId: opt(text),
  orderNumber: opt(text),
  status: text,
  destination: opt(text),
  stagingLocationCode: opt(text),
  cartons: int,
  pickedCartons: int,
  shortCartons: int,
  openCartons: opt(int),
  batchSeq: opt(int),
  windowStart: opt(text),
  windowEnd: opt(text),
  orderStatus: opt(text),
  holdReason: opt(text),
});

export const putawayTripDto = z.object({
  tripId: text,
  status: text,
  cartons: int,
  onCart: int,
  placed: int,
  returned: opt(int),
  nextStop: opt(z.object({ sequence: int, locationCode: text, lpns: z.array(text).optional() })),
});

export const packingSessionDto = z.object({
  taskId: text,
  taskNumber: text,
  orderNumber: opt(text),
  status: text,
  pickerName: opt(text),
  startedBy: opt(text),
  startedByName: opt(text),
  cartons: int,
  checkedCartons: opt(int),
  labeledCartons: opt(int),
  holdReason: opt(text),
});

export const cycleCountDto = z.object({
  countId: text,
  countNumber: text,
  status: text,
  triggerType: opt(text),
  // Kiểm mù: BE không trả số sổ sách, FE không bao giờ hiện / ghép từ API khác (docs 20)
  blind: opt(z.boolean()),
  plannedDate: opt(text),
  cartons: opt(int),
  countedCartons: opt(int),
});

export const putawayWaitingDto = z.object({
  taskId: text,
  lpn: text,
  sku: opt(text),
  lotNumber: opt(text),
  units: opt(z.number()),
  sourceLocationCode: opt(text),
  source: opt(text),
});

export const putBackDto = z.object({
  taskId: text,
  taskNumber: opt(text),
  orderNumber: opt(text),
  pickLineId: text,
  sku: opt(text),
  lpn: opt(text),
  fromLocationCode: opt(text),
  toQuarantine: opt(z.boolean()),
});

export const receiptDto = z.object({
  receiptId: text,
  number: text,
  receiptType: text,
  productionOrderCode: opt(text),
  status: text,
});

export const loadDto = z.object({
  loadId: text,
  code: text,
  status: text,
  carrierName: opt(text),
  vehiclePlate: opt(text),
  shipments: opt(int),
  cartons: opt(int),
});

export const incomingProductionDto = z.object({
  productionOrderId: text,
  code: text,
  status: text,
  salesOrderNumber: opt(text),
  deliveryBatchSeq: opt(int),
  needByDate: opt(text),
  expectedCompletionDate: opt(text),
  reason: text,
  daysLate: opt(int),
  cartons: opt(int),
  receivedCartons: opt(int),
});

export const myShiftDto = z.record(z.string(), z.number());

/** Khung ngoài: thẻ để `unknown`, parse từng thẻ sau. */
export const warehouseFloorEnvelopeDto = z
  .object({
    generatedAt: text,
    businessDate: text,
    warehouse: z.object({ id: text, code: text, name: text }),
    failedSections: z.array(text).optional(),
  })
  .passthrough();
