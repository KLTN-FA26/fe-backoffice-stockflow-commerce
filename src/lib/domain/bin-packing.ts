/**
 * Xếp thử một ô kệ — BE `BinPackingResponse` (`BinPackingService`, quyết định 2026-12-04; kltn-docs 05 BR-03, 06
 * BR-19). Đặt ở `lib/domain` để cất hàng (ô gợi ý của nhiệm vụ) và bản đồ kho (trang chi tiết vị trí) dùng chung một
 * hợp đồng mà không import chéo feature (cùng lý do `carton.ts`).
 */

import { z } from "zod";

import { BIN_PACKING_KINDS, BIN_PACKING_LEFT_REASONS, BIN_PACKING_REFUSALS } from "@/constants";

/** BE serialise BigDecimal thành số JSON; nhận cả chuỗi số, chặn NaN. */
const beDecimal = z.union([z.number(), z.string()]).transform(Number).pipe(z.number());

const placedSchema = z.object({
  lpn: z.string(),
  sku: z.string().nullish(),
  kind: z.enum(BIN_PACKING_KINDS),
  xMm: z.number().int(),
  yMm: z.number().int(),
  zMm: z.number().int(),
  widthMm: z.number().int().positive(),
  lengthMm: z.number().int().positive(),
  heightMm: z.number().int().positive(),
  turned: z.boolean(),
});

const leftSchema = z.object({
  lpn: z.string(),
  sku: z.string().nullish(),
  kind: z.enum(BIN_PACKING_KINDS),
  reason: z.enum(BIN_PACKING_LEFT_REASONS),
});

/**
 * BE bỏ trường null (NON_NULL): `heightM` vắng = tầng chưa có chiều cao thông thuỷ (không giới hạn cao), `fillPercent`
 * vắng khi không tính được thể tích ô, `refusal` vắng = ô nhận thùng (luôn vắng khi xem ô một mình).
 */
export const beBinPackingSchema = z.object({
  locationCode: z.string(),
  widthM: beDecimal.nullish(),
  lengthM: beDecimal.nullish(),
  heightM: beDecimal.nullish(),
  drawable: z.boolean(),
  fits: z.boolean(),
  fillPercent: beDecimal.nullish(),
  refusal: z.enum(BIN_PACKING_REFUSALS).nullish(),
  placed: z.array(placedSchema).default([]),
  left: z.array(leftSchema).default([]),
  /**
   * Chỉ API kho / kệ của bản đồ 3D: ô có thùng đang kiểm kê mù mà người xem không được biết sổ (docs 20 BR-07) — không
   * thùng nào, không `fillPercent`. Vắng (API một ô) = false.
   */
  countHidden: z.boolean().default(false),
});

/** BE `BinPackingsResponse` — nhiều ô một lần (kho / kệ), theo mã vị trí. */
export const beBinPackingsSchema = z.object({ bins: z.array(beBinPackingSchema) });

export type BinPacking = z.infer<typeof beBinPackingSchema>;
export type BinPackingPlaced = BinPacking["placed"][number];
export type BinPackingLeft = BinPacking["left"][number];

/**
 * "Lọt" khi BE xếp được mọi thùng đo được và — với nhiệm vụ cất — không từ chối ô (từ chối còn vì tải trọng, thứ
 * xếp thử không thấy). Ô không vẽ được (thiếu rộng / dài) không giới hạn gì nên luôn lọt.
 */
export function binPackingFits(packing: BinPacking): boolean {
  return packing.fits && !packing.refusal;
}

/** Cỡ ô theo mm cho khung 3D; null khi ô không vẽ được. Chiều cao null = không giới hạn. */
export function binSizeMm(
  packing: BinPacking,
): { widthMm: number; lengthMm: number; heightMm: number | null } | null {
  if (!packing.drawable || packing.widthM == null || packing.lengthM == null) return null;
  return {
    widthMm: Math.round(packing.widthM * 1000),
    lengthMm: Math.round(packing.lengthM * 1000),
    heightMm: packing.heightM == null ? null : Math.round(packing.heightM * 1000),
  };
}
