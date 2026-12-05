import { describe, expect, it } from "vitest";

import {
  ADMIN_ROUTES,
  GOODS_RECEIPT_PERMISSIONS,
  TOAST_MESSAGES,
  WORKSPACE_PATHS,
} from "@/constants";

import { putawayToastId, receiptOfTaskAction } from "./next-step";
import { task } from "./__tests__/fixtures";

const canAll = () => true;

describe("receiptOfTaskAction — nút 'Xem phiếu nhận →' sau khi cất một thùng", () => {
  it("vào phiếu trong tab theo kho, làm nổi dòng nhận của thùng", () => {
    const action = receiptOfTaskAction(
      task({ goodsReceiptId: "gr 1", goodsReceiptLineId: "grl-1", warehouseCode: "HCM" }),
      canAll,
    );
    expect(action).toEqual({
      label: TOAST_MESSAGES.nextStep.viewReceipt,
      href: `${ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receivingReceipt("gr 1"))}?highlight=grl-1`,
    });
  });

  it("thiếu mã kho → trang Phiếu nhận chung", () => {
    const action = receiptOfTaskAction(
      task({ goodsReceiptId: "gr-1", goodsReceiptLineId: null, warehouseCode: null }),
      canAll,
    );
    // Không có dòng nhận thì không bịa mục tiêu nổi
    expect(action?.href).toBe(ADMIN_ROUTES.receipts.detail("gr-1"));
  });

  it("thùng gỡ cách ly (không có phiếu) → không nút", () => {
    expect(
      receiptOfTaskAction(task({ goodsReceiptId: null, goodsReceiptLineId: null }), canAll),
    ).toBeUndefined();
  });

  it.each([[GOODS_RECEIPT_PERMISSIONS.viewPage], [GOODS_RECEIPT_PERMISSIONS.read]])(
    "thiếu quyền %s → không nút",
    (missing) => {
      expect(receiptOfTaskAction(task(), (code) => code !== missing)).toBeUndefined();
    },
  );

  it("cất thùng kế tiếp của cùng phiếu dùng cùng id toast (thay, không chồng)", () => {
    expect(putawayToastId(task({ id: "t-1", goodsReceiptId: "gr-1" }))).toBe(
      putawayToastId(task({ id: "t-2", goodsReceiptId: "gr-1" })),
    );
    expect(putawayToastId(task({ id: "t-1", goodsReceiptId: null }))).not.toBe(
      putawayToastId(task({ id: "t-2", goodsReceiptId: null })),
    );
  });
});
