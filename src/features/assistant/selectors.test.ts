import { describe, expect, it } from "vitest";

import { WAITING_ON_LABELS } from "@/constants/labels-assistant";

import { ApiError } from "@/lib/api/error";

import { collectionsFixture, nextStepsFixture } from "./__fixtures__/contract";
import { collectionsDto } from "./schemas-money";
import { nextStepsDto } from "./schemas";
import {
  assistantErrorMessage,
  isAssistantOff,
  isForbidden,
  labelOf,
  matchReasonTone,
  nextStepsState,
  priorityTone,
  safeAdminHref,
  sectionCount,
  severityTone,
  sortCollections,
} from "./selectors";

describe("safeAdminHref — chỉ đường dẫn back office", () => {
  it.each([
    ["/admin/orders/1", "/admin/orders/1"],
    ["/admin/orders?status=On%20Hold", "/admin/orders?status=On%20Hold"],
    ["https://evil.test/admin/", null],
    ["//evil.test/admin/x", null],
    ["/admin//evil.test", null],
    ["/admin/\\evil", null],
    ["/portal/orders", null],
    ["javascript:alert(1)", null],
    ["/admin/x\ny", null],
    [null, null],
    [undefined, null],
  ])("%s → %s", (input, expected) => {
    expect(safeAdminHref(input)).toBe(expected);
  });
});

describe("nhãn và tông", () => {
  it("giá trị lạ → 'Khác', tông trung tính", () => {
    expect(labelOf(WAITING_ON_LABELS, null)).toBe("Khác");
    expect(labelOf(WAITING_ON_LABELS, "CUSTOMER")).toBe("Chờ khách");
    expect(severityTone(null)).toBe("neutral");
    expect(priorityTone(null)).toBe("neutral");
  });

  it("INFO / WARN / CRITICAL → info / warning / danger", () => {
    expect([severityTone("INFO"), severityTone("WARN"), severityTone("CRITICAL")]).toEqual([
      "info",
      "warning",
      "danger",
    ]);
  });

  it("AMOUNT_ABOVE_DUE có chấm cảnh báo, lý do khác trung tính", () => {
    expect(matchReasonTone("AMOUNT_ABOVE_DUE")).toBe("warning");
    expect(matchReasonTone("AMOUNT_EXACT")).toBe("neutral");
    expect(matchReasonTone(null)).toBe("neutral");
  });

  it("count=null hoặc section lỗi → không hiện số", () => {
    expect(sectionCount({ count: null, failed: false })).toBeNull();
    expect(sectionCount({ count: 3, failed: true })).toBeNull();
    expect(sectionCount({ count: 0, failed: false })).toBe(0);
  });
});

describe("sắp xếp và trạng thái", () => {
  it("cần thu: HIGH trước, rồi ngày quá hạn, rồi số tiền", () => {
    const items = collectionsDto.parse(collectionsFixture).items;
    expect(sortCollections(items).map((i) => i.priority)).toEqual(["HIGH", "MEDIUM"]);
  });

  it("đơn có vướng mắc / chạy bình thường / chưa kiểm hết / không còn chạy", () => {
    const steps = nextStepsDto.parse(nextStepsFixture);
    expect(nextStepsState(steps)).toBe("blocked");
    expect(nextStepsState({ ...steps, blockers: [], movingNormally: true, notChecked: [] })).toBe(
      "moving",
    );
    expect(nextStepsState({ ...steps, blockers: [] })).toBe("unchecked");
    expect(nextStepsState({ ...steps, blockers: [], notChecked: [] })).toBe("notLive");
  });
});

describe("lỗi", () => {
  it("câu riêng theo mã BE", () => {
    const busy = new ApiError(409, "ASSISTANT_BUSY", "busy");
    expect(assistantErrorMessage(busy)).toMatch(/đang trả lời câu trước/);
    expect(assistantErrorMessage(new ApiError(429, "RATE_LIMITED", "x"))).toMatch(/ít phút/);
  });

  it("403 → không có quyền; mã lạ → chữ BE; không phải ApiError → câu chung", () => {
    const forbidden = new ApiError(403, "FORBIDDEN_X", "x");
    expect(isForbidden(forbidden)).toBe(true);
    expect(assistantErrorMessage(forbidden)).toMatch(/không có quyền/);
    expect(assistantErrorMessage(new ApiError(400, "OTHER", "Chữ BE"))).toBe("Chữ BE");
    expect(assistantErrorMessage(new Error("boom"))).toMatch(/Không tải được/);
  });

  it("trợ lý tắt: ASSISTANT_UNAVAILABLE (nháp) và ASSISTANT_DISABLED (chat)", () => {
    expect(isAssistantOff(new ApiError(503, "ASSISTANT_UNAVAILABLE", ""))).toBe(true);
    expect(isAssistantOff(new ApiError(503, "ASSISTANT_DISABLED", ""))).toBe(true);
    expect(isAssistantOff(new ApiError(503, "ASSISTANT_MISCONFIGURED", ""))).toBe(false);
  });
});
