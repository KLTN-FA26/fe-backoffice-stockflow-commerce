/**
 * Shipping — nhập thay mốc hành trình (hợp đồng P4: `POST /loads/{id}/tracking-milestones`, docs 09 §4.5, GT-16). Thân gửi
 * `{milestone, shipmentId?, note, version}`; `PICKED_UP` / `IN_TRANSIT` (mốc cũ) không còn ghi được (BE 400). Backend phải re-check
 * mọi rule dưới đây (thứ tự mốc, một lần mỗi lô, BR-55).
 */

import { z } from "zod";

import {
  JOURNEY_MILESTONES,
  SHIPPING_FIELD_MESSAGES as MSG,
  SHIPPING_LIMITS as L,
} from "@/constants";

/**
 * GT-16: Quản lý kho nhập thay mốc thì bắt buộc lý do ≤ 500 (mốc ghi rõ "Nhập thay"). `ARRIVED` phải nêu lô giao đã tới nơi
 * (hợp đồng P4: `shipmentId` bắt buộc với ARRIVED; mốc khác không gửi).
 */
export const journeyOnBehalfInputSchema = z
  .object({
    milestone: z.enum(JOURNEY_MILESTONES, { error: MSG.journeyMilestoneRequired }),
    shipmentId: z.string().trim().optional(),
    note: z.string().trim().min(1, MSG.journeyNoteRequired).max(L.journeyNoteMax, MSG.tooLong),
  })
  .refine((value) => value.milestone !== "ARRIVED" || !!value.shipmentId, {
    path: ["shipmentId"],
    message: MSG.journeyShipmentRequired,
  })
  .transform((value) =>
    value.milestone === "ARRIVED" ? value : { milestone: value.milestone, note: value.note },
  );
