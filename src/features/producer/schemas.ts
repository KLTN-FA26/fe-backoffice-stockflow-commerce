/**
 * Danh mục đơn vị sản xuất (kltn-docs 17 §4.3; BE `ProducerController`) — DTO parse tại biên API và schema form.
 * BE `default-property-inclusion: non_null`: trường null vắng mặt → `.nullish()`.
 */

import { z } from "zod";

import {
  PRODUCER_CHANNELS,
  PRODUCER_PRINT_LABELS as P,
  PRODUCER_STATUSES,
  PRODUCTION_LABELS,
  PRODUCTION_LIMITS as LIMITS,
} from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

const V = PRODUCTION_LABELS.producer.validation;

// ---- DTO -----------------------------------------------------------------------------------------------------------

/** BE `ProducerResponse`. */
export const producerDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  /** HOP-DONG-API 18/12 §9: null với đơn vị lưu trước — chưa khoá được vào phương án tới khi có địa chỉ. */
  address: z.string().nullish(),
  /** Toạ độ của địa chỉ chọn từ gợi ý Goong; vắng với đơn vị lưu trước — sửa phải chọn lại địa chỉ. */
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  contactName: z.string().nullish(),
  contactPhone: z.string().nullish(),
  email: z.string().nullish(),
  channel: z.enum(PRODUCER_CHANNELS),
  /** Thời gian sản xuất chuẩn (ngày) — dùng cho cảnh báo PO_NEEDED (BR-30). */
  standardLeadDays: z.number().int(),
  status: z.enum(PRODUCER_STATUSES),
  note: z.string().nullish(),
  version: z.number().int(),
  /** Cách in đơn vị khai (FE-02 §B10); rỗng = chưa khai, nhận mọi cách in. Số null = theo cách in. */
  printMethods: z
    .array(
      z.object({
        id: z.string(),
        code: z.string(),
        name: z.string(),
        status: z.string(),
        minOrderQuantity: z.number().int().nullish(),
        leadTimeDays: z.number().int().nullish(),
        effectiveMinOrderQuantity: z.number().int().nullish(),
        effectiveLeadTimeDays: z.number().int().nullish(),
      }),
    )
    .nullish()
    .transform((methods) => methods ?? []),
});

/** Cách in đang dùng để khai cho đơn vị (`GET /print-methods?status=ACTIVE`) — chỉ phần ô chọn cần. */
export const printMethodChoiceDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  minOrderQuantity: z.number().int().nullish(),
  leadTimeDays: z.number().int().nullish(),
});
export const printMethodChoiceListDto = z.array(printMethodChoiceDto);

export const producerPageDto = bePageSchema(producerDto);

// ---- Input ---------------------------------------------------------------------------------------------------------

/** BE `ProducerRequest.code` — "2-32 letters, digits, '-' or '_'"; BE viết hoa. */
const CODE = new RegExp(
  `^[A-Za-z0-9][A-Za-z0-9_-]{${LIMITS.producerCodeMin - 1},${LIMITS.producerCodeMax - 1}}$`,
);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTEGER = /^\d+$/;

/**
 * Form thêm / sửa đơn vị sản xuất — chuỗi thô của ô nhập, kiểm theo `@Size` / `@Min` / `@Max` của `ProducerRequest`.
 * Mã chỉ kiểm khi tạo (`editing` = false): BE bỏ qua mã khi sửa.
 */
export function producerFormSchema(editing: boolean) {
  return z
    .object({
      code: z.string().trim(),
      name: z.string().trim().min(1, V.nameRequired).max(LIMITS.producerNameMax, V.nameMax),
      // HOP-DONG-API 18/12 §9: địa chỉ bắt buộc (1–500) — Kế toán tính vận chuyển từ đây
      address: z
        .string()
        .trim()
        .min(1, V.addressRequired)
        .max(LIMITS.producerAddressMax, V.addressMax),
      // Toạ độ của gợi ý đã chọn; gõ tay hay sửa chữ sau khi chọn → null, chưa lưu được (BE cần cả hai)
      latitude: z.number().min(-90).max(90).nullable(),
      longitude: z.number().min(-180).max(180).nullable(),
      channel: z.enum(PRODUCER_CHANNELS),
      email: z.string().trim().max(LIMITS.emailMax, V.emailMax),
      contactName: z.string().trim().max(LIMITS.contactNameMax, V.contactNameMax),
      contactPhone: z.string().trim().max(LIMITS.contactPhoneMax, V.contactPhoneMax),
      standardLeadDays: z
        .string()
        .trim()
        // B44: bỏ trống = 14 ngày (BE mặc định); có nhập thì 1–365
        .refine((raw) => {
          if (raw === "") return true;
          if (!INTEGER.test(raw)) return false;
          const days = Number(raw);
          return days >= LIMITS.leadDaysMin && days <= LIMITS.leadDaysMax;
        }, V.leadDaysRange),
      note: z.string().trim().max(LIMITS.textMax, V.noteMax),
      status: z.enum(PRODUCER_STATUSES),
      // FE-02 §B10: minOrderQuantity từ 1, leadTimeDays 1–365; trống = theo cách in.
      printMethods: z.array(
        z.object({
          id: z.string(),
          minOrderQuantity: z
            .string()
            .trim()
            .refine((raw) => raw === "" || (INTEGER.test(raw) && Number(raw) >= 1), P.minRange),
          leadTimeDays: z
            .string()
            .trim()
            .refine(
              (raw) => raw === "" || (INTEGER.test(raw) && Number(raw) >= 1 && Number(raw) <= 365),
              P.leadRange,
            ),
        }),
      ),
    })
    .superRefine((value, ctx) => {
      if (!editing) {
        if (value.code === "")
          ctx.addIssue({ code: "custom", path: ["code"], message: V.codeRequired });
        else if (!CODE.test(value.code))
          ctx.addIssue({ code: "custom", path: ["code"], message: V.codeFormat });
      }
      if (value.address !== "" && (value.latitude === null || value.longitude === null))
        ctx.addIssue({ code: "custom", path: ["address"], message: V.addressPick });
      // Docs 17 §4.3: kênh Email cần địa chỉ nhận đơn (BE `Producer` — email bắt buộc khi channel = EMAIL)
      if (value.channel === "EMAIL" && value.email === "")
        ctx.addIssue({ code: "custom", path: ["email"], message: V.emailRequired });
      if (value.email !== "" && !EMAIL.test(value.email))
        ctx.addIssue({ code: "custom", path: ["email"], message: V.emailFormat });
    });
}
