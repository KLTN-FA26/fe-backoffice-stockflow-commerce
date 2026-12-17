/** Bộ khuôn mẫu theo hình dạng BE `PlateSetView` (BE bỏ trường null — `non_null`). Id cố định, không có thật. */

import { PLATE_SET_PERMISSIONS } from "@/constants";
import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";

import type { PermissionCode } from "@/lib/auth";
import type { PlateSet } from "../types";

export const SET_ID = "77777777-0000-4000-8000-000000000001";
export const PRODUCER_A = "33333333-0000-4000-8000-0000000000a1";
export const PRODUCER_B = "33333333-0000-4000-8000-0000000000b2";

export function plateSet(over: Partial<PlateSet> = {}): PlateSet {
  return {
    id: SET_ID,
    skus: [{ customerSkuId: "88888888-0000-4000-8000-000000000001", sku: "LY-GIAY-12OZ-NEX" }],
    methodCode: "FLEXO",
    plateReuse: "REUSABLE",
    plateCount: 4,
    cost: 3_200_000,
    cause: "NEW_DESIGN",
    companyBorne: false,
    status: "IN_USE",
    expired: false,
    holderId: PRODUCER_A,
    holderName: "Xưởng in Bình Dương",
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

const plateGrants = (grants: readonly PermissionCode[]) =>
  grants.filter((code) => (Object.values(PLATE_SET_PERMISSIONS) as string[]).includes(code));

/**
 * Quyền bộ khuôn theo seed BE V20270420000400, lấy từ grants mock của P0: SM đọc (KT đọc như SM, mock chưa có vai trò
 * KT); Điều phối đọc và thao tác.
 */
export const READ_ONLY: readonly PermissionCode[] = plateGrants(BE_ROLE_SEED_GRANTS.SALES_MANAGER);
export const READ_WRITE: readonly PermissionCode[] = plateGrants(
  BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR,
);
