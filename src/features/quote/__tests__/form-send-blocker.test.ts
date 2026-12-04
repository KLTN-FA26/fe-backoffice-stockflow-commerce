/** Vòng kiểm 3 (S2): "Lưu và gửi khách" báo điều kiện thiếu ĐẦU TIÊN theo danh sách "Đủ điều kiện gửi khách". */
import { describe, expect, it } from "vitest";

import { QUOTE_FREIGHT_ERROR_MESSAGES as M } from "@/constants/labels-quote-shipping";

import { formFreightReadiness, formSendBlockReason } from "../freight-selectors";

const LINE = { sku: "CUP-01", shippingSurchargePerCarton: "1000" };
const READY = {
  deliveryAddressId: "addr-1",
  originWarehouseId: "wh-1",
  lines: [LINE],
  estimateReady: true,
};

describe("formSendBlockReason", () => {
  it("thiếu cả địa chỉ, kho và ước tính → nói địa chỉ trước (không bảo bấm Ước tính)", () => {
    expect(
      formSendBlockReason(
        { ...READY, deliveryAddressId: "", originWarehouseId: "", estimateReady: false },
        false,
      ),
    ).toBe(M.QUOTE_DELIVERY_ADDRESS_REQUIRED);
  });
  it("có địa chỉ, thiếu kho → nói kho", () => {
    expect(
      formSendBlockReason({ ...READY, originWarehouseId: "", estimateReady: false }, false),
    ).toBe(M.QUOTE_ORIGIN_WAREHOUSE_REQUIRED);
  });
  it("đủ địa chỉ + kho, chưa ước tính lần nào → bấm Ước tính; đã ước tính nhưng cũ → ước tính lại", () => {
    expect(formSendBlockReason({ ...READY, estimateReady: false }, false)).toBe(
      M.QUOTE_SHIPPING_ESTIMATE_MISSING,
    );
    expect(formSendBlockReason({ ...READY, estimateReady: false }, true)).toBe(
      M.QUOTE_SHIPPING_ESTIMATE_STALE,
    );
  });
  it("chỉ thiếu phụ phí → nói phụ phí; đủ hết → null", () => {
    expect(
      formSendBlockReason({ ...READY, lines: [{ ...LINE, shippingSurchargePerCarton: "" }] }, true),
    ).toBe(M.QUOTE_SHIPPING_SURCHARGE_MISSING);
    expect(formSendBlockReason(READY, true)).toBeNull();
  });
  it("danh sách theo thứ tự địa chỉ → kho → ước tính → kích thước thùng → phụ phí", () => {
    expect(formFreightReadiness(READY).map((item) => item.key)).toEqual([
      "address",
      "warehouse",
      "estimate",
      "measures",
      "surcharges",
    ]);
  });
  it("ước tính có SKU chưa có kích thước thùng (INCOMPLETE) → chặn gửi, nói ai nhập kích thước", () => {
    const blocked = formSendBlockReason({ ...READY, unmeasuredSkus: ["KH-CUP-01"] }, true);
    expect(blocked).toBe(M.QUOTE_SHIPPING_FEE_INCOMPLETE);
    expect(blocked).toMatch(/kích thước thùng/);
    expect(formSendBlockReason({ ...READY, unmeasuredSkus: [] }, true)).toBeNull();
  });
});
