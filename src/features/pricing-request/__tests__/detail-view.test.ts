import { describe, expect, it } from "vitest";

import { sourceDocument, stripView } from "../detail-view";
import { pricingRequest } from "./fixtures";

const NO_SOURCE = { sourceQuoteRequestId: null };
const feasibility = {
  confirmedAt: "2026-12-18T03:00:00Z",
  confirmedBy: { id: "pc", name: "Điều phối Minh" },
  note: null,
};
const returned = (from: "ROUTING" | "COSTING") => ({
  at: "2026-12-18T04:00:00Z",
  by: { id: "u", name: "U" },
  reason: "Thiếu kho giao",
  from,
});

describe("chứng từ gốc của yêu cầu xin giá", () => {
  it("từ yêu cầu của khách: mở được theo id, không có số riêng", () => {
    expect(sourceDocument(pricingRequest())).toEqual({ kind: "quoteRequest", id: "qr-1" });
  });

  it("làm lại từ báo giá, từ đơn, hay sửa đơn: kèm số của chứng từ đó", () => {
    const quote = pricingRequest({
      ...NO_SOURCE,
      requotedFromQuoteId: "q-1",
      requotedFromQuoteNumber: "BG-0001",
    });
    expect(sourceDocument(quote)).toEqual({ kind: "quote", id: "q-1", number: "BG-0001" });
    const order = pricingRequest({
      ...NO_SOURCE,
      requotedFromOrderId: "o-1",
      requotedFromOrderNumber: "SO-0001",
    });
    expect(sourceDocument(order)).toEqual({ kind: "order", id: "o-1", number: "SO-0001" });
    const amendment = pricingRequest({
      ...NO_SOURCE,
      amendsOrderId: "o-2",
      amendsOrderNumber: "SO-0002",
    });
    expect(sourceDocument(amendment)).toEqual({ kind: "order", id: "o-2", number: "SO-0002" });
  });

  it("đặt lại theo SKU: không có chứng từ gốc", () => {
    expect(sourceDocument(pricingRequest({ ...NO_SOURCE, source: "REORDER" }))).toBeNull();
  });
});

describe("dải tiến độ của yêu cầu xin giá", () => {
  it("chờ Điều phối: bước đầu nói ai giữ và hạn", () => {
    const view = stripView(pricingRequest());
    expect(view.current).toBe(0);
    expect(view.notes[0]).toBe("Điều phối, hạn 19/12/2026 09:00");
    expect(view.alert).toBeUndefined();
  });

  it("chờ Kế toán, đã quá hạn: bước một có giờ xong, bước hai có hạn và báo quá hạn", () => {
    const view = stripView(
      pricingRequest({
        status: "AWAITING_COST",
        feasibility,
        costDueAt: "2026-12-18T09:00:00Z",
        overdue: true,
      }),
    );
    expect(view.notes).toEqual(["18/12/2026 10:00", "Kế toán, hạn 18/12/2026 16:00"]);
    expect(view.alert).toEqual({ index: 1, text: "Quá hạn" });
  });

  it("bị trả lại: báo ở bước đã rời, không còn hạn của ai", () => {
    const view = stripView(pricingRequest({ status: "RETURNED", returned: returned("ROUTING") }));
    expect(view.notes).toEqual([null, null]);
    expect(view.alert).toEqual({ index: 0, text: "Trả lại" });
    const fromCosting = pricingRequest({
      status: "RETURNED",
      feasibility,
      returned: returned("COSTING"),
      costDueAt: "2026-12-18T09:00:00Z",
    });
    expect(stripView(fromCosting)).toMatchObject({
      current: 1,
      notes: ["18/12/2026 10:00", null],
      alert: { index: 1, text: "Trả lại" },
    });
  });

  it("đã huỷ: không nhắc hạn", () => {
    const view = stripView(pricingRequest({ status: "CANCELLED", overdue: true }));
    expect(view.notes).toEqual([null, null]);
    expect(view.alert?.text).toBe("Đã huỷ");
    expect(view.endTone).toBe("muted");
  });
});
