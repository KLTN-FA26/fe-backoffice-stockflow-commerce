/** Câu hệ thống trong lịch sử đơn sản xuất (BE `ProductionOrder#move`) hiện bằng tiếng Việt; lý do gõ tay giữ nguyên. */
import { describe, expect, it } from "vitest";

import { productionReasonText } from "../history-reason";

describe("productionReasonText", () => {
  it.each([
    ["Print sample round 1 uploaded", "Gửi mẫu in vòng 1"],
    ["Print sample round 2 approved by the customer", "Khách duyệt mẫu in vòng 2"],
    [
      "Goods arrived on receipt GR-20261224-0001 before mass printing was recorded (03 BR-15)",
      "Hàng về theo phiếu GR-20261224-0001 trước khi ghi nhận in",
    ],
    ["Received in full on receipt GR-20261224-0003", "Nhập đủ theo phiếu GR-20261224-0003"],
    [
      "Received in part on receipt GR-20261224-0001; the rest stays open (03 BR-10)",
      "Nhập một phần theo phiếu GR-20261224-0001",
    ],
    ["Replaces damaged cartons (17 BR-31)", "Bù thùng hỏng"],
    [
      "Sales order SO-20261224-000001 was cancelled: CUSTOMER_REQUEST - Khách đổi mẫu",
      "Đơn bán SO-20261224-000001 bị huỷ: Khách yêu cầu, Khách đổi mẫu",
    ],
    [
      "Sales order SO-20261224-000001 was cancelled: DUPLICATE_ORDER",
      "Đơn bán SO-20261224-000001 bị huỷ: Đơn trùng",
    ],
    [
      "Sales order SO-20261224-000001 had its rest closed",
      "Đơn bán SO-20261224-000001 đã đóng phần còn lại",
    ],
    [
      "The order is printed at warehouse DNI now, where no one workshop takes this draft over: draw it up again for a workshop there",
      "Đơn bán chuyển sang kho DNI, cần lập lại đơn ở đó",
    ],
    [
      "The make-up of shortfall card SO-20261224-000001-GT1 was cancelled with the rest of the order",
      "Huỷ giao bù của thẻ SO-20261224-000001-GT1",
    ],
  ])("%s", (reason, shown) => {
    expect(productionReasonText(reason)).toBe(shown);
  });

  it("lý do người dùng gõ và câu chưa biết giữ nguyên văn", () => {
    expect(productionReasonText("  Khách xin dời in  ")).toBe("Khách xin dời in");
    expect(productionReasonText("Something new")).toBe("Something new");
  });
});
