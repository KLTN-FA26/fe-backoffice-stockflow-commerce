/** Bộ khuôn mẫu theo hình dạng BE `PlateSetView` (BE bỏ trường null — `non_null`). Id cố định, không có thật. */

import { PLATE_SET_PERMISSIONS } from "../pending-shared";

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

/** Quyền theo seed BE V20270420000400: SM, KT đọc; Điều phối, Quản trị đọc và thao tác. */
export const READ_ONLY: readonly PermissionCode[] = [
  PLATE_SET_PERMISSIONS.viewPage,
  PLATE_SET_PERMISSIONS.read,
];
export const READ_WRITE: readonly PermissionCode[] = [...READ_ONLY, PLATE_SET_PERMISSIONS.update];
