import { describe, expect, it } from "vitest";

import { formatDeliveryWindow, isSingleDayWindow } from "@/lib/format/delivery-window";
import { readinessReasons } from "@/lib/api/mock-contract-readiness";
import { refuse } from "@/lib/api/mock-quote-refusal";

import {
  cartonMismatches,
  draftSectionId,
  planCoverage,
  prefillDeadlines,
  sectionOfPath,
} from "./contract-draft";
import { emptyBatchRows } from "./sales-contract-batch-plan";
import { contractSendReadinessSchema, readinessBlocks } from "./sales-contract-readiness";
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

  it("mock: mỗi lần từ chối thành lý do; lỗi lịch giao theo ô thành WINDOW_MISSING / WINDOW_PAST", () => {
    expect(readinessReasons(() => undefined)).toEqual([]);
    expect(
      readinessReasons(() => refuse(409, "CONTRACT_MERGE_ASK_PENDING", "Khách đang xin gộp.")),
    ).toEqual([{ code: "MERGE_ASK_PENDING", field: null, message: "Khách đang xin gộp." }]);
    expect(
      readinessReasons(() =>
        refuse(409, "DELIVERY_SCHEDULE_INVALID", "Lịch giao không hợp lệ.", [
          { field: "deliverySchedule[0].windowStart", message: "Đợt 1 chưa có ngày giao." },
          { field: "deliverySchedule[1].windowEnd", message: "Đợt 2 ở quá khứ." },
        ]),
      ).map((reason) => reason.code),
    ).toEqual(["WINDOW_MISSING", "WINDOW_PAST"]);
  });
});
