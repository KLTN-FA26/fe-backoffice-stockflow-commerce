/**
 * Phần việc khuôn của một SKU (hợp đồng bảng giá khuôn §3.4, BE `PlateWork`): Sales thấy làm mới / bù thêm / làm lại / dùng
 * lại mấy bản, giá một bản và thành tiền. Có trên dòng yêu cầu xin giá, kiểm phí khuôn của báo giá và lượt duyệt giá nên đặt
 * ở `lib/domain` (feature không import chéo nhau). Tiền do BE tính; ở đây chỉ ghép chữ.
 */

import { z } from "zod";

import {
  PLATE_WORK_CAUSE_LABELS as CAUSES,
  PLATE_WORK_LABELS as L,
  PLATE_WORK_NOT_CHARGED_LABELS as NOT_CHARGED,
} from "@/constants/labels-plate-work";
import {
  PLATE_FEE_DECISION_LABELS,
  PLATE_FEE_REASON_LABELS,
} from "@/constants/labels-quote-costing";
import {
  PLATE_FEE_DECISIONS,
  PLATE_FEE_REASONS,
  PLATE_SET_CAUSES,
} from "@/constants/quote-costing";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { omittedOrNull, tolerantEnum } from "@/lib/validation/primitives";

/**
 * Một lần làm khách trả. `unitPrice` null khi tiền được sửa tay (còn `amount`) hoặc chưa có trong bảng giá (`amount` cũng
 * null). `plateCount` vắng ở BE trước bảng giá.
 */
export const plateMakingSchema = z.object({
  plateSetId: z.string(),
  cause: omittedOrNull(tolerantEnum(PLATE_SET_CAUSES)),
  plateCount: omittedOrNull(z.number().int()),
  unitPrice: omittedOrNull(z.number()),
  amount: omittedOrNull(z.number()),
});

/** `makings` rỗng khi dùng lại, và khi chưa biết phải làm gì (`PLATE_REMAKE_COST_MISSING`, `PLATE_SET_MISSING`). */
export const plateWorkSchema = z.object({
  decision: tolerantEnum(PLATE_FEE_DECISIONS),
  /** null trên báo giá đã gửi. */
  reason: omittedOrNull(tolerantEnum(PLATE_FEE_REASONS)),
  methodCode: omittedOrNull(z.string()),
  methodName: omittedOrNull(z.string()),
  /** Số bản SKU in cùng lúc; null khi không biết. */
  totalPlates: omittedOrNull(z.number().int()),
  keepUntil: omittedOrNull(z.string()),
  makings: z.array(plateMakingSchema).default([]),
});

export type PlateMaking = z.infer<typeof plateMakingSchema>;
export type PlateWorkFacts = z.infer<typeof plateWorkSchema>;

/** Một dòng chữ của phần việc; `waiting` = còn chờ ai đó (giá, hay quyết làm lại). */
export interface PlateWorkLine {
  key: string;
  text: string;
  waiting: boolean;
}

const money = (value: number) => formatMoney(value, "VND");
const plates = (count: number) => L.plates(formatNumber(count));

/** "Bù thêm 1/4 bản": số bản làm trên tổng số bản, chỉ khi làm một phần. */
function makingWork(making: PlateMaking, totalPlates: number | null): string {
  const { cause, plateCount } = making;
  const work = cause && cause !== "UNKNOWN" ? CAUSES[cause] : L.making;
  if (!plateCount) return work;
  const part = cause === "PARTIAL" && totalPlates !== null && totalPlates > plateCount;
  const count = part
    ? L.platesOf(formatNumber(plateCount), formatNumber(totalPlates))
    : plates(plateCount);
  return `${work} ${count}`;
}

function makingMoney({ unitPrice, amount }: PlateMaking, withAmount: boolean): string {
  if (unitPrice !== null)
    return `${L.times(money(unitPrice))}${withAmount && amount !== null ? L.equals(money(amount)) : ""}`;
  return L.and(amount !== null ? money(amount) : L.noPrice);
}

/** Không có lần làm nào: dùng lại (ai đã trả khi không phải khách này), hoặc điều còn chờ. */
function withoutMakings({ decision, reason, totalPlates }: PlateWorkFacts): PlateWorkLine | null {
  const known = reason && reason !== "UNKNOWN" ? reason : null;
  if (decision === "REFUSED") {
    const count = totalPlates === null ? null : plates(totalPlates);
    const why = known ? NOT_CHARGED[known] : undefined;
    const text = why
      ? `${count ?? ""}${count ? L.and(why) : why}`
      : [L.reuse, count].filter(Boolean).join(" ");
    return { key: decision, text, waiting: false };
  }
  // NOT_READY waits for a price, the coordinator's remake or a plate set. REQUIRED without its makings comes from a back end
  // before the price list: the reason is all there is to say.
  if (decision === "NOT_READY")
    return {
      key: decision,
      text: known ? PLATE_FEE_REASON_LABELS[known] : PLATE_FEE_DECISION_LABELS.NOT_READY,
      waiting: true,
    };
  return known ? { key: known, text: PLATE_FEE_REASON_LABELS[known], waiting: false } : null;
}

/** Phần việc thành chữ, mỗi lần làm một dòng: việc trước, tiền sau. `withAmount` thêm thành tiền (chỗ không có cột tiền). */
export function plateWorkLines(work: PlateWorkFacts, withAmount = false): PlateWorkLine[] {
  if (work.makings.length === 0) {
    const line = withoutMakings(work);
    return line ? [line] : [];
  }
  return work.makings.map((making) => ({
    key: making.plateSetId,
    text: makingWork(making, work.totalPlates) + makingMoney(making, withAmount),
    waiting: making.unitPrice === null && making.amount === null,
  }));
}

/** Giá một lần làm khuôn, chỉ đọc trước khi quyết. `plateCount` null = chưa biết số bản. */
export interface PlatePriceFacts {
  plateCount: number | null;
  unitPrice: number | null;
}

/** "3 bản × 500.000 ₫ = 1.500.000 ₫"; chưa biết số bản thì "500.000 ₫ / bản"; chưa có trong bảng giá thì nói vậy. */
export function platePriceText({ plateCount, unitPrice }: PlatePriceFacts): string {
  if (unitPrice === null)
    return plateCount === null ? L.noPrice : plates(plateCount) + L.and(L.noPrice);
  if (plateCount === null) return L.perPlate(money(unitPrice));
  return plates(plateCount) + L.times(money(unitPrice)) + L.equals(money(plateCount * unitPrice));
}
