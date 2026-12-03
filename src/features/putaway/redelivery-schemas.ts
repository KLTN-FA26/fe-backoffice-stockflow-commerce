/**
 * WF-05 giao lại (chốt 2026-12-02) — zod DTO, khớp BE `PutawayTripController` (`/putaway-trips/held-orders`,
 * `/{id}/bin-options`, `/{id}/cartons/{lpn}/assignment`). Đơn giao thất bại ON_HOLD tới khi Sale quyết định; thùng hãng
 * hoàn về nằm ở khu xuất hàng ban đầu, cất lên kệ là tuỳ chọn.
 */

import { z } from "zod";

import {
  HELD_CARTON_STATES,
  PUTAWAY_FIELD_MESSAGES,
  PUTAWAY_LIMITS,
  PUTAWAY_SUGGESTION_REASONS,
} from "@/constants";

/** BE `HeldCartonView` — `state` nói lần quét sẽ làm gì: ELIGIBLE quét được, ON_THIS_TRIP đã trên xe này. */
export const beHeldCartonSchema = z.object({
  putawayTaskId: z.string(),
  lpn: z.string(),
  sku: z.string(),
  lotNumber: z.string().nullish(),
  quantity: z.number().int(),
  locationCode: z.string(),
  state: z.enum(HELD_CARTON_STATES),
});

/** BE `HeldOrderView` — `status` là mã BE (`ON_HOLD`), `locations` các khu xuất hàng đang giữ thùng. */
export const beHeldOrderSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  status: z.string(),
  holdReason: z.string().nullish(),
  eligible: z.number().int(),
  onThisTrip: z.number().int(),
  locations: z.array(z.string()),
  cartons: z.array(beHeldCartonSchema),
});

export const beHeldOrderListSchema = z.array(beHeldOrderSchema);

/**
 * BE `BinOption` — sức chứa còn lại cho chính thùng này (m³, docs 06 BR-01), đã trừ chỗ giữ của mọi thùng khác (kể
 * cả thùng cùng chuyến) — nhiều thùng chọn cùng một ô kệ không bao giờ được gợi ý vượt sức chứa. `reason` OVERFLOW:
 * khu tràn khi không ô kệ nào nhận (docs 05 BR-13).
 */
export const beBinOptionSchema = z.object({
  locationCode: z.string(),
  reason: z.union([z.enum(PUTAWAY_SUGGESTION_REASONS), z.literal("OVERFLOW")]),
  freeVolumeM3: z.number().nullish(),
  freeWeightKg: z.number().nullish(),
  assigned: z.boolean(),
});

/** BE `CartonBinOptions` — mặc định là ô kệ chuyến đã gán khi bắt đầu đi (`assignedLocationCode`). */
export const beCartonBinOptionsSchema = z.object({
  putawayTaskId: z.string(),
  lpn: z.string().nullish(),
  assignedLocationCode: z.string().nullish(),
  cartonVolumeM3: z.number().nullish(),
  options: z.array(beBinOptionSchema),
});

export const beCartonBinOptionListSchema = z.array(beCartonBinOptionsSchema);

/** BE `PutawayTripRequests.Assignment` — `locationCode` @NotBlank @Size(max = 64). */
export const tripAssignInputSchema = z.object({
  locationCode: z
    .string()
    .trim()
    .min(1, PUTAWAY_FIELD_MESSAGES.locationRequired)
    .max(PUTAWAY_LIMITS.codeMax, PUTAWAY_FIELD_MESSAGES.codeTooLong),
});
