/**
 * DTO kho và sản xuất: tìm thùng (contract §3.2), danh sách cần đôn đốc (§3.3). Parse một lần ở `api.ts`. Quy ước null /
 * enum: xem `schemas.ts`.
 */
import { z } from "zod";

import {
  ASSISTANT_PRIORITIES,
  CARTON_OPEN_WORK_KINDS,
  CARTON_TIMELINE_WITHHELD,
  CARTON_WHERE_TO_LOOK,
  FOLLOW_UP_REASONS,
} from "@/constants/assistant";

import { tolerantEnum } from "./schemas";

const localDate = z.iso.date();
const instant = z.iso.datetime({ offset: true });

/* §3.2 Carton investigation */
export const cartonInvestigationDto = z.object({
  lpn: z.string(),
  sku: z.string(),
  status: z.string(),
  stockStatus: z.string().nullish(),
  locationCode: z.string().nullish(),
  warehouseCode: z.string(),
  lotNumber: z.string().nullish(),
  receivedAt: instant.nullish(),
  timeline: z.array(
    z.object({
      at: instant,
      movementType: z.string(),
      from: z.string().nullish(),
      to: z.string().nullish(),
      reference: z.string().nullish(),
      by: z.string().nullish(),
    }),
  ),
  timelineTotal: z.number().int().nullish(),
  timelineWithheld: tolerantEnum(CARTON_TIMELINE_WITHHELD).optional(),
  openWork: z.array(
    z.object({
      kind: tolerantEnum(CARTON_OPEN_WORK_KINDS),
      reference: z.string(),
      status: z.string().nullish(),
      href: z.string().nullish(),
    }),
  ),
  whereToLook: z.array(
    z.object({
      locationCode: z.string(),
      why: tolerantEnum(CARTON_WHERE_TO_LOOK),
      detail: z.string(),
    }),
  ),
});

/* §3.3 Production follow-ups */
export const followUpItemDto = z.object({
  productionOrderId: z.string(),
  code: z.string(),
  /** Kho in lệnh này. */
  warehouseCode: z.string().nullish(),
  status: z.string(),
  reason: tolerantEnum(FOLLOW_UP_REASONS),
  expectedCompletion: localDate.nullish(),
  neededBy: localDate.nullish(),
  daysLate: z.number().int().nullish(),
  cartons: z.number().int().nonnegative(),
  receivedCartons: z.number().int().nonnegative(),
  affects: z.array(
    z.object({
      orderNumber: z.string().nullish(),
      batchSeq: z.number().int().nullish(),
      customerName: z.string().nullish(),
      windowStart: localDate.nullish(),
      windowEnd: localDate.nullish(),
    }),
  ),
  priority: tolerantEnum(ASSISTANT_PRIORITIES),
  href: z.string().nullish(),
});
export const followUpsDto = z.object({
  today: localDate,
  items: z.array(followUpItemDto),
  total: z.number().int().nonnegative(),
  truncated: z.boolean(),
});
