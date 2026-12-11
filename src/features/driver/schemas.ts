/**
 * Hồ sơ tài xế theo kho (docs 09 §2 actor Tài xế, §3 `DriverProfile`, BR-48; BE `DriverController`) — DTO trả về, parse
 * tại biên API. BE `default-property-inclusion: non_null`: trường null thì vắng mặt → `.nullish()`.
 */

import { z } from "zod";

import { DRIVER_CHANGE_KINDS, DRIVER_STATUSES } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

/** BE `DriverResponse`: tên hiển thị lấy từ tài khoản (`app_user.full_name`), kho đi kèm để bảng không phải tra danh mục. */
export const beDriverSchema = z.object({
  driverId: z.string(),
  userId: z.string(),
  username: z.string(),
  fullName: z.string().nullish(),
  /** Tài khoản đăng nhập còn hoạt động (không bị khoá / vô hiệu hoá ở màn Người dùng). */
  userActive: z.boolean(),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  /** Kho của hồ sơ không còn trong kho Admin gán cho tài khoản — không phân vào chuyến được (q5). */
  warehouseMismatch: z.boolean(),
  /** Kho Admin gán cho tài khoản (`user_warehouse`) — chuyển kho chỉ tới các kho này (q5). */
  assignedWarehouseIds: z.array(z.string()).default([]),
  licenseClass: z.string(),
  phone: z.string(),
  status: z.enum(DRIVER_STATUSES),
  note: z.string().nullish(),
  /** Gửi lại khi sửa (409 OPTIMISTIC_LOCK nếu đã đổi). */
  version: z.number().int(),
  createdAt: z.string().nullish(),
  lastModifiedAt: z.string().nullish(),
});

export const beDriverPageSchema = bePageSchema(beDriverSchema);

/** BE `DriverChangeResponse`: hồ sơ sau thay đổi; `fromWarehouse*` chỉ có khi chuyển kho, `reason` khi Ngưng / chuyển kho. */
export const beDriverChangeSchema = z.object({
  changeId: z.string(),
  kind: z.enum(DRIVER_CHANGE_KINDS),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  fromWarehouseId: z.string().nullish(),
  fromWarehouseCode: z.string().nullish(),
  licenseClass: z.string(),
  phone: z.string(),
  status: z.string(),
  note: z.string().nullish(),
  reason: z.string().nullish(),
  changedBy: z.string().nullish(),
  changedAt: z.string().nullish(),
});

export const beDriverChangeListSchema = z.array(beDriverChangeSchema);

/** BE `DriverCandidateResponse`: tài khoản active, có vai trò Tài xế, được gán kho, chưa có hồ sơ. */
export const beDriverCandidateSchema = z.object({
  userId: z.string(),
  username: z.string(),
  fullName: z.string().nullish(),
});

export const beDriverCandidateListSchema = z.array(beDriverCandidateSchema);
