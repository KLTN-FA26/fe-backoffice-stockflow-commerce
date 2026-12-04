/**
 * Bảng sức chứa kho (docs 06 §4.6, BR-20) — parse một lần tại biên API (api-conventions §3.2).
 * Hợp đồng: BE `WarehouseCapacityService.Board` / `.Group` (`GET /warehouse-capacity`), `WarehouseResponse`
 * (`GET /warehouses/{id}`). BE `default-property-inclusion: non_null` → trường null vắng mặt → `.nullish()`.
 */

import { z } from "zod";

import { CAPACITY_GROUP_KINDS, UI_LABELS, WAREHOUSE_CAPACITY_LIMITS } from "@/constants";

const V = UI_LABELS.warehouseCapacity.validation;
const LIMITS = WAREHOUSE_CAPACITY_LIMITS;

/** BE `BigDecimal` → số JSON; nhận cả chuỗi số, chặn NaN. */
const beDecimal = z.union([z.number(), z.string()]).transform(Number).pipe(z.number());

// ---- DTO -----------------------------------------------------------------------------------------------------------

/**
 * Một dòng dưới cấp kho (docs 06 §4.6 bước 4). Khu vực không có sức chứa (BR-19, chốt 2026-11-13) nên
 * `capacityM3` / `freeM3` / phần trăm vắng mặt; nhóm `NO_ZONE` không có `id` / `name`.
 */
export const capacityGroupDto = z.object({
  key: z.string(),
  kind: z.enum(CAPACITY_GROUP_KINDS),
  id: z.string().nullish(),
  code: z.string().nullish(),
  name: z.string().nullish(),
  capacityM3: beDecimal.nullish(),
  occupiedM3: beDecimal,
  freeM3: beDecimal.nullish(),
  occupiedPercent: beDecimal.nullish(),
  freePercent: beDecimal.nullish(),
  binsWithoutVolume: z.number().int(),
});

/**
 * Bảng của một kho (docs 06 §4.6 bước 3, BR-20) — tính khi đọc, không lưu. m³ 3 số lẻ, % là 0–100 hai số lẻ,
 * vắng khi kho chưa có sức chứa. Còn trống dự kiến / nếu duyệt hết có thể âm.
 */
export const capacityBoardDto = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string(),
  warehouseName: z.string(),
  active: z.boolean(),
  /** (0, 1] — 0.85 là 85% (docs 06 §4.6 bước 2, C43). */
  utilizationFactor: beDecimal,
  binVolumeM3: beDecimal,
  capacityM3: beDecimal,
  occupiedM3: beDecimal,
  occupiedKg: beDecimal,
  incomingM3: beDecimal,
  projectedFreeM3: beDecimal,
  pendingM3: beDecimal,
  freeIfAllApprovedM3: beDecimal,
  outgoingM3: beDecimal,
  occupiedPercent: beDecimal.nullish(),
  projectedFreePercent: beDecimal.nullish(),
  binsWithoutVolume: z.number().int(),
  cartonsWithoutSize: z.number().int(),
  productionCartonsWithoutSize: z.number().int(),
  groups: z.array(capacityGroupDto),
});

export const capacityBoardListDto = z.array(capacityBoardDto);

/** Phần của `WarehouseResponse` cần để gửi lại `PUT /warehouses/{id}` (thay toàn bộ) khi sửa hệ số. */
export const factorWarehouseDto = z.object({
  id: z.string(),
  prefix: z.string(),
  name: z.string(),
  address: z.string(),
  returnAddress: z.string().nullish(),
  mapWidth: beDecimal,
  mapHeight: beDecimal,
  version: z.number().int(),
  utilizationFactor: beDecimal.nullish(),
  /** Khe hở giữa các thùng khi xếp thử (mm); kho cũ chưa có → mặc định của BE. */
  binClearanceMm: z.number().int().nullish(),
});

// ---- Input ---------------------------------------------------------------------------------------------------------

const DECIMALS = new RegExp(`^\\d+(?:[.,]\\d{1,${LIMITS.factorPercentDecimals}})?$`);
const percentOf = (raw: string) => Number(raw.trim().replace(",", "."));

const WHOLE = /^\d+$/;

/**
 * Form "Thiết lập xếp hàng vào bin" — người dùng nhập phần trăm và khe hở.
 * Docs 06 §4.6 bước 2 + open-questions C43 (chốt lại 2026-12-04): một hệ số cho cả kho, trong [70%, 100%], mặc định
 * 100%, cũng là mức lấp tối đa của bin khi cất hàng (05 BR-03). BE `UpdateWarehouseRequest.utilizationFactor`
 * `@DecimalMin("0.7") @DecimalMax(1) @Digits(fraction=4)`; `binClearanceMm` số nguyên `@DecimalMin(0) @DecimalMax(50)`.
 */
export const utilizationFactorInput = z.object({
  factorPercent: z
    .string()
    .trim()
    .min(1, V.factorRequired)
    .refine((raw) => DECIMALS.test(raw), V.factorDecimals)
    // C43 (chốt lại 2026-12-04): 70% ≤ hệ số ≤ 100%
    .refine((raw) => {
      const percent = percentOf(raw);
      return percent >= LIMITS.factorPercentMin && percent <= LIMITS.factorPercentMax;
    }, V.factorRange),
  binClearanceMm: z
    .string()
    .trim()
    .min(1, V.clearanceRequired)
    // C43 (chốt lại 2026-12-04): khe hở mỗi kho, số nguyên 0–50 mm
    .refine((raw) => WHOLE.test(raw), V.clearanceWhole)
    .refine((raw) => Number(raw) <= LIMITS.clearanceMmMax, V.clearanceRange),
});

/** Phần trăm đã kiểm (chuỗi form) → hệ số BE (0, 1], 4 số lẻ. */
export const factorFromPercent = (raw: string): number =>
  Number((percentOf(raw) / LIMITS.factorPercentMax).toFixed(LIMITS.factorPercentDecimals + 2));
