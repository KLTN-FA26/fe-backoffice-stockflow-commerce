/** Bộ khuôn mẫu theo hình dạng BE `PlateSetView` (BE bỏ trường null — `non_null`). Id cố định, không có thật. */

import { PLATE_PRICE_PERMISSIONS, PLATE_SET_PERMISSIONS } from "@/constants";
import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";

import type { PermissionCode } from "@/lib/auth";
import type { PlateSet } from "../types";

export const SET_ID = "77777777-0000-4000-8000-000000000001";
export const WORKSHOP_A = "33333333-0000-4000-8000-0000000000a1";
export const WORKSHOP_B = "33333333-0000-4000-8000-0000000000b2";

export function plateSet(over: Partial<PlateSet> = {}): PlateSet {
  return {
    id: SET_ID,
    skus: [{ customerSkuId: "88888888-0000-4000-8000-000000000001", sku: "LY-GIAY-12OZ-NEX" }],
    methodCode: "FLEXO",
    plateReuse: "REUSABLE",
    plateCount: 4,
    cost: 2_000_000,
    unitPrice: 500_000,
    cause: "NEW_DESIGN",
    companyBorne: false,
    status: "IN_USE",
    expired: false,
    holderWorkshopId: WORKSHOP_A,
    holderWorkshopName: "Xưởng Bình Dương",
    holderWarehouseId: "22222222-0000-4000-8000-0000000000c1",
    holderWarehouseName: "Kho Hồ Chí Minh",
    madeOn: "2026-09-02",
    unitsPrinted: 48_000,
    keepUntil: "2027-09-02",
    feeState: "CARRIED",
    version: 3,
    history: [],
    productionOrders: [],
    ...over,
  };
}

const CODES: readonly string[] = [
  ...Object.values(PLATE_SET_PERMISSIONS),
  ...Object.values(PLATE_PRICE_PERMISSIONS),
];
const plateGrants = (grants: readonly PermissionCode[]) =>
  grants.filter((code) => CODES.includes(code));

/**
 * Quyền bộ khuôn và bảng giá khuôn theo seed BE, lấy từ grants mock của P0: Sale Manager đọc bộ khuôn và giữ giá; Kế toán
 * chỉ đọc cả hai; Điều phối đọc và thao tác bộ khuôn, chỉ đọc giá.
 */
export const PRICE_KEEPER: readonly PermissionCode[] = plateGrants(
  BE_ROLE_SEED_GRANTS.SALES_MANAGER,
);
export const READ_ONLY: readonly PermissionCode[] = PRICE_KEEPER.filter(
  (code) => code !== PLATE_PRICE_PERMISSIONS.update,
);
export const READ_WRITE: readonly PermissionCode[] = plateGrants(
  BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR,
);
