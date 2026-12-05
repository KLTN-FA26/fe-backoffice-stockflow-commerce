import { describe, expect, it } from "vitest";

import { formatDeliveryWindow, isSingleDayWindow } from "@/lib/format/delivery-window";

import {
  cartonMismatches,
  draftSectionId,
  planCoverage,
  prefillDeadlines,
  sectionOfPath,
} from "./contract-draft";
import { emptyBatchRows } from "./sales-contract-batch-plan";
import {
  contractSendReadinessSchema,
  readinessBlocks,
  readinessFieldsOf,
  readinessReasonText,
} from "./sales-contract-readiness";
import { salesContractDtoSchema } from "./sales-contract-schemas";
import { contractDraft } from "./__fixtures__/contract";

describe("kế hoạch 2 — giao chậm nhất ngày X", () => {
  it("hai ngày trùng → 'Chậm nhất dd/mm/yyyy'; khoảng cũ vẫn là khoảng", () => {
    expect(formatDeliveryWindow("2026-12-09", "2026-12-09")).toBe("Chậm nhất 09/12/2026");
    expect(formatDeliveryWindow("2026-12-09", "2026-12-11")).toBe("09/12/2026 – 11/12/2026");
    expect(isSingleDayWindow("2026-12-09", "2026-12-09")).toBe(true);
    expect(isSingleDayWindow("2026-12-09", "2026-12-11")).toBe(false);
  });

  it("đợt trống nhận ngày khách gợi ý cùng thứ tự; đợt đã có ngày giữ nguyên", () => {
    const rows = emptyBatchRows(3, ["l1"]);
    rows[1] = { ...rows[1]!, windowStart: "2026-12-20", windowEnd: "2026-12-20" };
    const { schedule, filled } = prefillDeadlines(rows, ["2026-12-09", "2026-12-23"]);
    expect(filled).toEqual([0]);
    expect(schedule[0]).toMatchObject({ windowStart: "2026-12-09", windowEnd: "2026-12-09" });
    expect(schedule[1]?.windowEnd).toBe("2026-12-20");
    expect(schedule[2]?.windowEnd).toBe("");
  });

  it("thêm đợt mới lấy ngày gợi ý của đúng đợt đó", () => {
    expect(emptyBatchRows(2, ["l1"], ["2026-12-09", "2026-12-23"])[1]).toMatchObject({
      windowStart: "2026-12-23",
      windowEnd: "2026-12-23",
    });
  });

  it("suggestedDeliveryDates vắng mặt → mảng rỗng", () => {
    expect(salesContractDtoSchema.parse(contractDraft).suggestedDeliveryDates).toEqual([]);
    expect(
      salesContractDtoSchema.parse({ ...contractDraft, suggestedDeliveryDates: ["2026-12-09"] })
        .suggestedDeliveryDates,
    ).toEqual(["2026-12-09"]);
  });
});

describe("kế hoạch 2 — nhắc do FE tính (không khoá nút)", () => {
  it("lịch thanh toán thiếu / dư so với tổng đơn", () => {
    expect(planCoverage(100, 100)).toBeNull();
    expect(planCoverage(50, 200)).toEqual({ percent: 25, diff: -150 });
    expect(planCoverage(220, 200)).toEqual({ percent: 110, diff: 20 });
    expect(planCoverage(10, 0)).toBeNull();
  });

  it("chỉ giữ dòng chia lệch số thùng", () => {
    const gap = { orderLineId: "a", sku: "A", ordered: 10, scheduled: 10, diff: 0 };
    expect(cartonMismatches([gap, { ...gap, orderLineId: "b", scheduled: 6, diff: -4 }])).toEqual([
      { ...gap, orderLineId: "b", scheduled: 6, diff: -4 },
    ]);
  });

  it("ô → phần soạn", () => {
    expect(sectionOfPath("deliverySchedule.0.windowEnd")).toBe("schedule");
    expect(sectionOfPath("paymentPlan.root")).toBe("payment");
    expect(sectionOfPath("buyerSignerName")).toBe("signers");
    expect(sectionOfPath("penaltyPercent")).toBe("terms");
    expect(draftSectionId("payment")).toBe("contract-draft-payment");
  });
});

describe("kế hoạch 2 — send-readiness", () => {
  it("schema dễ dãi: reasons vắng → []; field / params vắng hay null đều nhận", () => {
    expect(contractSendReadinessSchema.parse({ ready: true })).toEqual({
      ready: true,
      reasons: [],
    });
    const parsed = contractSendReadinessSchema.parse({
      ready: false,
      reasons: [
        { code: "X", message: "m", field: null },
        { code: "Y", message: "n" },
      ],
    });
    expect(parsed.reasons).toHaveLength(2);
  });

  it("chỉ ready=false mới khoá; đang tải / lỗi (không có dữ liệu) thì không", () => {
    expect(readinessBlocks(undefined)).toBeNull();
    expect(readinessBlocks({ ready: true, reasons: [] })).toBeNull();
    expect(readinessBlocks({ ready: false, reasons: [] })).toBe(1);
    expect(
      readinessBlocks({
        ready: false,
        reasons: [
          { code: "A", message: "a", field: null, params: null },
          { code: "B", message: "b", field: null, params: null },
        ],
      }),
    ).toBe(2);
  });

  it("nhãn ngắn theo code + params của BE; mã lạ → câu của BE", () => {
    const text = (code: string, params?: Record<string, unknown>) =>
      readinessReasonText({ code, message: "câu BE", field: null, params: params ?? null });
    expect(text("WINDOW_MISSING", { batch: 2 })).toBe("Đợt 2: chưa có hạn giao");
    expect(text("WINDOW_PAST", { batch: 1 })).toBe("Đợt 1: hạn giao đã qua");
    expect(text("CONTENT_STALE", { reason: "PLAN_TOTAL_MISMATCH" })).toBe(
      "Thanh toán lệch tổng đơn",
    );
    expect(text("CONTENT_STALE", { reason: "UNSCHEDULED_LINES" })).toBe("Lịch giao lệch số thùng");
    expect(text("SUPPLEMENT_OPEN", { quoteNumber: "QT-9" })).toBe("Báo giá bổ sung QT-9 đang mở");
    expect(text("MERGE_ASK_PENDING", { count: 1, quoteNumber: "QT-1" })).toBe(
      "Khách đang xin gộp hàng",
    );
    expect(text("SOMETHING_NEW")).toBe("câu BE");
  });

  it("câu dưới ô không lặp số đợt; lý do không gắn ô thì không tô ô nào", () => {
    expect(
      readinessFieldsOf({
        ready: false,
        reasons: [
          {
            code: "WINDOW_PAST",
            field: "deliverySchedule[1].windowStart",
            message: "m",
            params: { batch: 2 },
          },
          { code: "MERGE_ASK_PENDING", field: null, message: "m", params: null },
        ],
      }),
    ).toEqual([{ field: "deliverySchedule[1].windowStart", message: "Hạn giao đã qua" }]);
  });
});
