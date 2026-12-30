/**
 * Xưởng in của kho (ADR-0023; BE `WorkshopController`) — DTO parse tại biên API và schema form. BE bỏ field null khỏi JSON
 * → `.nullish()`.
 */

import { z } from "zod";

import { WORKSHOP_LABELS, WORKSHOP_LIMITS as LIMITS, WORKSHOP_STATUSES } from "@/constants";

const V = WORKSHOP_LABELS.validation;

// ---- DTO -----------------------------------------------------------------------------------------------------------

/** Một cách in xưởng khai. Số null = theo cách in; `effective…` là số đang áp dụng. Chỉ để xem, không chặn việc gì. */
export const workshopMethodDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.string(),
  minOrderQuantity: z.number().int().nullish(),
  leadTimeDays: z.number().int().nullish(),
  effectiveMinOrderQuantity: z.number().int().nullish(),
  effectiveLeadTimeDays: z.number().int().nullish(),
});

/** Việc xưởng đang có — chỉ `GET /workshops/{id}` trả. */
export const workshopUsageDto = z.object({
  draftProductionOrders: z.number().int(),
  openProductionOrders: z.number().int(),
  plateSets: z.number().int(),
});

/** BE `WorkshopResponse`. `printMethods` rỗng = xưởng không in được gì. */
export const workshopDto = z.object({
  id: z.string(),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  code: z.string(),
  name: z.string(),
  managerName: z.string().nullish(),
  managerPhone: z.string().nullish(),
  standardLeadDays: z.number().int(),
  status: z.enum(WORKSHOP_STATUSES),
  printMethods: z
    .array(workshopMethodDto)
    .nullish()
    .transform((methods) => methods ?? []),
  usage: workshopUsageDto.nullish(),
  version: z.number().int(),
});
export const workshopListDto = z.array(workshopDto);

/**
 * BE `WorkshopProgress`: số thùng của các đơn đã gửi in và chưa kết thúc, cộng theo xưởng. Mã, tên xưởng và kho đã có ở
 * `workshopDto` nên không đọc lại.
 */
export const workshopProgressDto = z.object({
  workshopId: z.string(),
  openProductionOrders: z.number().int(),
  cartons: z.number().int(),
  awaitingReceiptCartons: z.number().int(),
  receivedCartons: z.number().int(),
  remainingCartons: z.number().int(),
});
export const workshopProgressListDto = z.array(workshopProgressDto);

/** Cách in đang dùng để khai (`GET /print-methods?status=ACTIVE`) — chỉ phần ô chọn cần. */
export const printMethodChoiceDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  minOrderQuantity: z.number().int().nullish(),
  leadTimeDays: z.number().int().nullish(),
});
export const printMethodChoiceListDto = z.array(printMethodChoiceDto);

// ---- Input ---------------------------------------------------------------------------------------------------------

const CODE = new RegExp(`^[A-Za-z0-9][A-Za-z0-9_-]{${LIMITS.codeMin - 1},${LIMITS.codeMax - 1}}$`);
const INTEGER = /^\d+$/;
const intBetween = (raw: string, min: number, max = Number.MAX_SAFE_INTEGER) =>
  INTEGER.test(raw) && Number(raw) >= min && Number(raw) <= max;

/** Form thêm / sửa xưởng — chuỗi thô của ô nhập. Kho và mã chỉ nhập khi tạo: BE không bao giờ đổi hai trường này. */
export function workshopFormSchema(editing: boolean) {
  return z
    .object({
      warehouseId: z.string(),
      code: z.string().trim(),
      name: z.string().trim().min(1, V.nameRequired).max(LIMITS.nameMax, V.nameMax),
      managerName: z.string().trim().max(LIMITS.managerNameMax, V.managerNameMax),
      managerPhone: z.string().trim().max(LIMITS.managerPhoneMax, V.managerPhoneMax),
      // B44: bỏ trống = 14 ngày (BE mặc định); có nhập thì 1–365
      standardLeadDays: z
        .string()
        .trim()
        .refine(
          (raw) => raw === "" || intBetween(raw, LIMITS.leadDaysMin, LIMITS.leadDaysMax),
          V.leadDaysRange,
        ),
      printMethods: z.array(
        z.object({
          id: z.string(),
          minOrderQuantity: z
            .string()
            .trim()
            .refine((raw) => raw === "" || intBetween(raw, 1), V.minRange),
          leadTimeDays: z
            .string()
            .trim()
            .refine(
              (raw) => raw === "" || intBetween(raw, LIMITS.leadDaysMin, LIMITS.leadDaysMax),
              V.leadRange,
            ),
        }),
      ),
    })
    .superRefine((value, ctx) => {
      if (editing) return;
      if (value.warehouseId === "")
        ctx.addIssue({ code: "custom", path: ["warehouseId"], message: V.warehouseRequired });
      if (value.code === "")
        ctx.addIssue({ code: "custom", path: ["code"], message: V.codeRequired });
      else if (!CODE.test(value.code))
        ctx.addIssue({ code: "custom", path: ["code"], message: V.codeFormat });
    });
}
