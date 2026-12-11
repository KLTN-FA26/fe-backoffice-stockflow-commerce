import type { z } from "zod";

import type { DriverUpdateValues } from "./input-schemas";
import type { beDriverCandidateSchema, beDriverChangeSchema, beDriverSchema } from "./schemas";

export type Driver = z.infer<typeof beDriverSchema>;
export type DriverChange = z.infer<typeof beDriverChangeSchema>;
export type DriverCandidate = z.infer<typeof beDriverCandidateSchema>;
export type {
  DriverCreateInput,
  DriverCreateValues,
  DriverTransferInput,
  DriverUpdateInput,
  DriverUpdateValues,
} from "./input-schemas";

/** Sửa hồ sơ: `version` của lần đọc trước (BE trả 409 OPTIMISTIC_LOCK nếu đã đổi). */
export interface UpdateDriverInput {
  driverId: string;
  version: number;
  body: DriverUpdateValues;
}

/** Ngưng cần lý do (BE `DriverStatusRequest`); cho làm lại thì không bắt buộc. */
export interface SetDriverStatusInput {
  driver: Driver;
  status: Driver["status"];
  reason?: string;
}

export interface TransferDriverInput {
  driver: Driver;
  toWarehouseId: string;
  reason: string;
}
