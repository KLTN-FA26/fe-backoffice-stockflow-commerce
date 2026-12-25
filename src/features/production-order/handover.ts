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

/** Số thùng còn phải làm của một dòng theo bản đơn mới nhất; dòng không còn trên đơn → 0. */
export const remainingCartonsOf = (
  order: Pick<ProductionOrder, "lines">,
  productionOrderLineId: string,
): number => order.lines.find((line) => line.id === productionOrderLineId)?.remainingCartons ?? 0;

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

/** Câu chung của BE nêu dòng sai đầu tiên (đếm từ 1) và số thùng dòng đó còn bàn giao được. */
const FIRST_REFUSED = /^Receipt line (\d+): .*? (\d+) are left to hand over/;

/**
 * Các dòng BE từ chối vì vượt (`lines[i].cartons`) → dòng form và câu báo. Câu của từng dòng BE đã dịch, không có số, nên số
 * còn bàn giao được chỉ có ở dòng sai đầu tiên. Số này có thể nhỏ hơn "Còn phải làm" của đơn: BE trừ cả thùng kho đang đếm
 * trên phiếu kho tự lập.
 */
export function handoverLineErrors(
  error: unknown,
  rowOf: readonly number[],
): { row: number; message: string }[] {
  if (!(error instanceof ApiError) || error.code !== "HANDOVER_EXCEEDS_PRODUCTION_ORDER") return [];
  const [, first, left] = FIRST_REFUSED.exec(error.message) ?? [];
  return Object.keys(error.fieldErrors ?? {}).flatMap((field) => {
    const sent = Number(/^lines\[(\d+)\]\.cartons$/.exec(field)?.[1]);
    const row = rowOf[sent];
    if (row === undefined) return [];
    const message =
      sent + 1 === Number(first) ? V.exceeds(formatNumber(Number(left))) : V.exceedsRemaining;
    return [{ row, message }];
  });
}

/** Tổng thùng của một lần bàn giao đang chờ kho đếm. */
export const openHandoverCartons = (
  handover: Pick<ProductionOrder["openHandovers"][number], "lines">,
) => handover.lines.reduce((sum, line) => sum + line.cartons, 0);
