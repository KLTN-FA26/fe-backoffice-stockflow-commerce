import { describe, expect, it } from "vitest";

import {
  ADMIN_ROUTES,
  PUTAWAY_TASK_PERMISSIONS,
  RECEIPT_STATUS,
  TOAST_MESSAGES,
} from "@/constants";

import { confirmedReceiptAction, putawayHrefOfReceipt } from "./next-step";

const RECEIPT = {
  id: "r-1",
  status: RECEIPT_STATUS.IN_PUTAWAY,
  warehouseId: "wh-1",
  warehouseCode: "HCM",
} as const;
const canPutaway = (code: string) => code === PUTAWAY_TASK_PERMISSIONS.viewPage;

describe("confirmedReceiptAction — nút 'Cất hàng theo phiếu →' sau khi xác nhận nhập kho", () => {
  it("phiếu In Putaway + vào được màn Cất hàng → nút tới màn Cất hàng của kho, lọc theo phiếu, không kèm highlight", () => {
    const action = confirmedReceiptAction(RECEIPT, canPutaway);
    expect(action).toEqual({
      label: TOAST_MESSAGES.nextStep.openPutaway,
      href: ADMIN_ROUTES.warehouseMap.putawayForReceipt("HCM", "r-1"),
    });
    expect(action?.href).not.toContain("highlight");
  });

  it("thiếu mã kho → route cũ tra id kho ra prefix", () => {
    expect(putawayHrefOfReceipt({ ...RECEIPT, warehouseCode: null })).toBe(
      ADMIN_ROUTES.putaway.byReceipt("wh-1", "r-1"),
    );
  });

  it("không có thùng chờ cất (phiếu không ở In Putaway) → không nút", () => {
    expect(
      confirmedReceiptAction({ ...RECEIPT, status: RECEIPT_STATUS.CONFIRMED }, canPutaway),
    ).toBeUndefined();
  });

  it("không có quyền vào màn Cất hàng → không nút", () => {
    expect(confirmedReceiptAction(RECEIPT, () => false)).toBeUndefined();
  });
});
