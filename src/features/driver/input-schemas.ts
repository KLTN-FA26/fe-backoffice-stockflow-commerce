/**
 * Form gắn / sửa hồ sơ tài xế, form chuyển kho — phản chiếu `DriverRequest`, `DriverUpdateRequest`,
 * `DriverTransferRequest` của BE (docs 09 §3 `DriverProfile`, BR-48). Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import {
  DRIVER_FIELD_MESSAGES as MSG,
  DRIVER_LICENSE_CLASSES,
  DRIVER_LIMITS as LIMITS,
} from "@/constants";

/** Điện thoại sau khi bỏ dấu cách / chấm / gạch: "+" đầu tuỳ chọn rồi 8–15 chữ số (BE `DriverRequest.phone`). */
const PHONE_SHAPE = new RegExp(`^\\+?\\d{${LIMITS.phoneDigitsMin},${LIMITS.phoneDigitsMax}}$`);

/** Bỏ dấu cách, chấm, gạch ngang người dùng hay gõ ("0901 234 567") — BE nhận chuỗi đã gọn. */
export function normalizePhone(phone: string): string {
  return phone.trim().replace(/[\s.-]/g, "");
}

const optionalText = (message: string) =>
  z
    .string()
    .trim()
    .max(LIMITS.textMax, message)
    .transform((v) => (v === "" ? undefined : v));

const profileFields = {
  // Form bắt đầu trống ("") → kiểm "đã chọn" trước, rồi mới thu về đúng tập hạng BE nhận
  licenseClass: z
    .string()
    .min(1, MSG.licenseRequired)
    .pipe(z.enum(DRIVER_LICENSE_CLASSES, { error: MSG.licenseRequired })),
  phone: z
    .string()
    .trim()
    .min(1, MSG.phoneRequired)
    .max(LIMITS.phoneMax, MSG.phoneShape)
    .transform(normalizePhone)
    .refine((v) => PHONE_SHAPE.test(v), MSG.phoneShape),
  note: optionalText(MSG.noteTooLong),
};

/** Sửa hồ sơ: chỉ hạng bằng, điện thoại, ghi chú — không đổi tài khoản, không đổi kho (đổi kho = chuyển kho). */
export const driverUpdateSchema = z.object(profileFields);

/** Gắn hồ sơ: tài khoản Tài xế được gán kho này và chưa có hồ sơ (BE re-check DRIVER_USER_NOT_DRIVER, …_NOT_ASSIGNED). */
export const driverCreateSchema = z.object({
  // BR-48: tài xế thuộc một kho; Quản lý kho chỉ gắn cho kho mình (BE re-check phạm vi kho)
  warehouseId: z.string().min(1, MSG.warehouseRequired),
  userId: z.string().min(1, MSG.userRequired),
  ...profileFields,
});

export type DriverCreateInput = z.input<typeof driverCreateSchema>;
export type DriverCreateValues = z.output<typeof driverCreateSchema>;
export type DriverUpdateInput = z.input<typeof driverUpdateSchema>;
export type DriverUpdateValues = z.output<typeof driverUpdateSchema>;

/** Chuyển kho (q5, giống xe): kho đích khác kho hiện tại, bắt buộc lý do. */
export function driverTransferSchema(currentWarehouseId: string) {
  return z.object({
    toWarehouseId: z
      .string()
      .min(1, MSG.warehouseRequired)
      .refine((v) => v !== currentWarehouseId, MSG.sameWarehouse),
    reason: z.string().trim().min(1, MSG.reasonRequired).max(LIMITS.textMax, MSG.reasonTooLong),
  });
}

export type DriverTransferInput = z.input<ReturnType<typeof driverTransferSchema>>;
