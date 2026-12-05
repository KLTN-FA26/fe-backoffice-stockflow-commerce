/**
 * Màn thực hiện cất hàng (2026-12-02) — zod DTO, khớp BE `PutawayTripController` (`/{id}/bin-options`,
 * `/{id}/cartons/{lpn}/assignment`). Thùng bên vận chuyển hoàn về không cất lên kệ (03/12/2026): chờ giao lại ở khu xuất hoặc vào
 * cách ly.
 */

import { z } from "zod";

import { PUTAWAY_FIELD_MESSAGES, PUTAWAY_LIMITS, PUTAWAY_SUGGESTION_REASONS } from "@/constants";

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
