import { describe, expect, it } from "vitest";

import { PRODUCTION_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { productionOrderErrorMessage } from "../errors";

const draftReceipts = (message: string) =>
  new ApiError(409, "PRODUCTION_ORDER_HAS_DRAFT_RECEIPTS", message);

describe("productionOrderErrorMessage — phiếu nhập nháp (UNH-DRAFT-RCPT)", () => {
  it("hiện nguyên văn câu của BE: mã phiếu + việc cần làm", () => {
    const message =
      "Đơn sản xuất PRD-20261129-0001 còn phiếu nhập nháp PNK-20261129-0001: Kho huỷ phiếu nhập nháp PNK-20261129-0001 rồi bấm lại.";
    expect(productionOrderErrorMessage(draftReceipts(message))).toBe(message);
  });
  it("BE không có câu riêng → câu chung của module", () => {
    expect(productionOrderErrorMessage(draftReceipts("PRODUCTION_ORDER_HAS_DRAFT_RECEIPTS"))).toBe(
      PRODUCTION_ERROR_MESSAGES.PRODUCTION_ORDER_HAS_DRAFT_RECEIPTS,
    );
  });
});
