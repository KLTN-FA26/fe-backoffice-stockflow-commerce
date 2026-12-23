/**
 * Chọn xưởng khi lập đơn sản xuất — logic thuần (ADR-0023; BE `ProductionOrderService.choose`). Một xưởng đang dùng:
 * không có gì để chọn, body không mang xưởng. Nhiều xưởng: Điều phối chọn xưởng, dòng và số thùng. Không gợi ý xưởng.
 */

import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import type {
  WorkshopChoiceBody,
  WorkshopOption,
  WorkshopOptionLine,
} from "./workshop-choice-schemas";

/** `cartons`: số thùng đang gõ của từng dòng đã tick (dòng không có trong đây là không giao xưởng này). */
export interface WorkshopDraft {
  workshopId: string | null;
  cartons: Readonly<Record<string, string>>;
}

export const EMPTY_DRAFT: WorkshopDraft = { workshopId: null, cartons: {} };

const WHOLE = /^[1-9]\d*$/;

/** Số thùng hợp lệ của một dòng: số nguyên từ 1 tới phần còn thiếu (BE 409 PRODUCTION_ORDER_EXCEEDS_SHORTAGE). */
export const validCartons = (
  value: string | undefined,
  line: Pick<WorkshopOptionLine, "lackingCartons">,
): boolean =>
  value !== undefined && WHOLE.test(value.trim()) && Number(value) <= line.lackingCartons;

const skusOf = (lines: readonly WorkshopOptionLine[]) => lines.map((line) => line.sku).join(", ");

export interface WorkshopChoiceState {
  /** `null` khi kho không có xưởng, hoặc có nhiều xưởng mà chưa chọn. */
  option: WorkshopOption | null;
  /** Kho có nhiều xưởng đang dùng: phải chọn. */
  choosing: boolean;
  /** Lý do chưa lập được, hiện cạnh nút; `null` = lập được. */
  blocked: string | null;
  /** Phần body gửi BE; `null` khi chưa lập được. */
  body: WorkshopChoiceBody | null;
  /** Dòng và số thùng đơn nháp sẽ có. */
  picked: { orderLineId: string; cartons: number }[];
}

const blockedState = (
  option: WorkshopOption | null,
  choosing: boolean,
  blocked: string,
): WorkshopChoiceState => ({ option, choosing, blocked, body: null, picked: [] });

export function workshopChoice(
  options: readonly WorkshopOption[],
  draft: WorkshopDraft,
): WorkshopChoiceState {
  const only = options.length === 1 ? options[0] : undefined;
  if (options.length === 0) return blockedState(null, false, L.noWorkshop);
  if (only) {
    if (only.lines.length === 0) return blockedState(only, false, L.nothingShort);
    // Xưởng duy nhất nhận mọi dòng còn thiếu: một dòng không in được là BE từ chối cả đơn
    const refused = only.lines.filter((line) => !line.printable);
    if (refused.length > 0)
      return blockedState(only, false, L.cannotPrint(only.workshopName, skusOf(refused)));
    return {
      option: only,
      choosing: false,
      blocked: null,
      body: {},
      picked: only.lines.map((line) => ({
        orderLineId: line.orderLineId,
        cartons: line.lackingCartons,
      })),
    };
  }
  if (options.every((option) => option.lines.length === 0))
    return blockedState(null, true, L.nothingShort);
  const chosen = options.find((option) => option.workshopId === draft.workshopId);
  if (!chosen) return blockedState(null, true, L.pickWorkshop);
  if (!chosen.lines.some((line) => line.printable))
    return blockedState(chosen, true, L.cannotPrint(chosen.workshopName, skusOf(chosen.lines)));
  const ticked = chosen.lines.filter(
    (line) => line.printable && draft.cartons[line.orderLineId] !== undefined,
  );
  if (ticked.length === 0) return blockedState(chosen, true, L.pickLines);
  if (ticked.some((line) => !validCartons(draft.cartons[line.orderLineId], line)))
    return blockedState(chosen, true, L.pickCartons);
  const picked = ticked.map((line) => ({
    orderLineId: line.orderLineId,
    cartons: Number(draft.cartons[line.orderLineId]),
  }));
  return {
    option: chosen,
    choosing: true,
    blocked: null,
    body: { workshopId: chosen.workshopId, lines: picked },
    picked,
  };
}

/** Tick mọi dòng xưởng in được, mỗi dòng nhận hết phần còn thiếu. */
export const allCartons = (option: WorkshopOption): Record<string, string> =>
  Object.fromEntries(
    option.lines
      .filter((line) => line.printable)
      .map((line) => [line.orderLineId, String(line.lackingCartons)]),
  );

/** Đợt còn thiếu thùng sau khi giao phần đang chọn — kho nhiều xưởng thì còn phải lập tiếp cho xưởng khác. */
export const stillLacking = (
  option: Pick<WorkshopOption, "lines"> | null,
  picked: WorkshopChoiceState["picked"],
): boolean => {
  const given = new Map(picked.map((line) => [line.orderLineId, line.cartons]));
  return !!option?.lines.some((line) => line.lackingCartons > (given.get(line.orderLineId) ?? 0));
};

/** Xưởng in được mấy dòng trong số dòng cần làm — dữ kiện hiện cạnh tên xưởng. */
export const printsOf = (option: WorkshopOption, skus?: ReadonlySet<string>) => {
  const lines = skus ? option.lines.filter((line) => skus.has(line.sku)) : option.lines;
  return { prints: lines.filter((line) => line.printable).length, total: lines.length };
};

/**
 * Chọn xưởng cho đơn bù thùng hỏng (17 §4.13): số thùng đã có từ phiếu ghi hỏng, chỉ chọn xưởng. Xưởng phải in được mọi mã
 * cần bù — BE 409 WORKSHOP_CANNOT_PRINT; mã không có trong dữ kiện của đợt thì để BE trả lời.
 */
export function replacementChoice(
  options: readonly WorkshopOption[],
  workshopId: string | null,
  skus: ReadonlySet<string>,
): {
  option: WorkshopOption | null;
  choosing: boolean;
  blocked: string | null;
  workshopId?: string;
} {
  if (options.length === 0) return { option: null, choosing: false, blocked: L.noWorkshop };
  const choosing = options.length > 1;
  const option = choosing
    ? options.find((item) => item.workshopId === workshopId)
    : (options[0] ?? null);
  if (!option) return { option: null, choosing, blocked: L.pickWorkshop };
  const refused = option.lines.filter((line) => skus.has(line.sku) && !line.printable);
  return {
    option,
    choosing,
    blocked: refused.length > 0 ? L.cannotPrint(option.workshopName, skusOf(refused)) : null,
    workshopId: choosing ? option.workshopId : undefined,
  };
}
