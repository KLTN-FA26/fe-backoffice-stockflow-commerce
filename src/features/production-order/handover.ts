/**
 * Form bàn giao thùng đã in (kltn-docs 17 §4.3 bước 11; BE `ProductionHandoverRequest`) — kiểm và dựng body, thuần.
 * UI-only: Backend phải re-check số còn phải làm dưới khoá của đơn (409 HANDOVER_EXCEEDS_PRODUCTION_ORDER).
 */

import { z } from "zod";

import { PRODUCTION_LABELS, PRODUCTION_LIMITS as LIMITS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { formatNumber } from "@/lib/format";

import type { HandOverInput } from "./handover-api";
import type { ProductionOrder } from "./types";

const V = PRODUCTION_LABELS.handover.validation;
const POSITIVE_INT = /^[1-9]\d*$/;

const handoverLineInput = z
  .object({
    productionOrderLineId: z.string(),
    sku: z.string(),
    /** Chép từ đơn để kiểm, không gửi lên. */
    remainingCartons: z.number().int(),
    /** Trống = lần này không bàn giao dòng đó. */
    cartons: z.string().trim(),
  })
  .superRefine((line, ctx) => {
    if (line.cartons === "") return;
    const message = !POSITIVE_INT.test(line.cartons)
      ? V.whole
      : Number(line.cartons) > line.remainingCartons
        ? V.exceeds(formatNumber(line.remainingCartons))
        : null;
    if (message) ctx.addIssue({ code: "custom", path: ["cartons"], message });
  });

export const handoverInput = z.object({
  lines: z
    .array(handoverLineInput)
    .refine((lines) => lines.some((line) => line.cartons !== ""), V.empty),
  note: z.string().trim().max(LIMITS.handoverNoteMax, V.noteMax),
});

export type HandoverValues = z.infer<typeof handoverInput>;

/** Dòng còn thùng phải làm, ô số thùng để trống: người bàn giao gõ số đã in xong. */
export const handoverValuesOf = (order: Pick<ProductionOrder, "lines">): HandoverValues => ({
  lines: order.lines
    .filter((line) => line.remainingCartons > 0)
    .map((line) => ({
      productionOrderLineId: line.id,
      sku: line.sku,
      remainingCartons: line.remainingCartons,
      cartons: "",
    })),
  note: "",
});

/** Tổng thùng đang gõ; ô trống hoặc chưa hợp lệ không cộng. */
export const handoverTotal = (lines: readonly Pick<HandoverValues["lines"][number], "cartons">[]) =>
  lines.reduce(
    (sum, line) => (POSITIVE_INT.test(line.cartons) ? sum + Number(line.cartons) : sum),
    0,
  );

/** Chỉ gửi dòng có số thùng; `rowOf[i]` = dòng form của `lines[i]`, để báo lỗi của BE đúng dòng. */
export function handoverBodyOf(
  productionOrderId: string,
  values: HandoverValues,
): { body: HandOverInput; rowOf: number[] } {
  const rowOf: number[] = [];
  const lines = values.lines.flatMap((line, index) => {
    if (line.cartons === "") return [];
    rowOf.push(index);
    return [{ productionOrderLineId: line.productionOrderLineId, cartons: Number(line.cartons) }];
  });
  return { body: { productionOrderId, lines, note: values.note || undefined }, rowOf };
}

/**
 * Các dòng BE từ chối vì vượt (`lines[i].cartons`) → dòng form và số còn bàn giao được. BE ghi số đó trong câu
 * "… N are left to hand over …"; không đọc được thì báo chung ở chân hộp thoại.
 */
export function handoverLineErrors(
  error: unknown,
  rowOf: readonly number[],
): { row: number; message: string }[] {
  if (!(error instanceof ApiError) || error.code !== "HANDOVER_EXCEEDS_PRODUCTION_ORDER") return [];
  return Object.entries(error.fieldErrors ?? {}).flatMap(([field, message]) => {
    const row = rowOf[Number(/^lines\[(\d+)\]\.cartons$/.exec(field)?.[1])];
    const left = /(\d+) are left to hand over/.exec(message)?.[1];
    return row === undefined || left === undefined
      ? []
      : [{ row, message: V.exceeds(formatNumber(Number(left))) }];
  });
}

/** Tổng thùng của một lần bàn giao đang chờ kho đếm. */
export const openHandoverCartons = (
  handover: Pick<ProductionOrder["openHandovers"][number], "lines">,
) => handover.lines.reduce((sum, line) => sum + line.cartons, 0);
