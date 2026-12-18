import { describe, expect, it } from "vitest";

import { allowedReviewActions } from "../lifecycle";
import {
  customerSkuPrefix,
  designArtifactListSchema,
  designDecisionInputSchema,
  designDtoSchema,
} from "../schemas";
import {
  checkCustomerSkuInput,
  currentSubmission,
  duplicatedCustomerSkus,
  historyActor,
  historyNote,
  isDecidable,
  labelOf,
  waitingSince,
} from "../selectors";
import { ARTIFACTS, PENDING_DESIGN } from "./fixtures";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const canApprove = (code: PermissionCode) => code === "design-designs:APPROVE";
const cannot = () => false;

describe("designDecisionInputSchema (12 BR-06; DesignReviewService.java:170-182)", () => {
  it.each([
    ["thiếu lý do", ""],
    ["lý do toàn khoảng trắng", "   \n "],
    ["2001 ký tự", "a".repeat(2001)],
  ])("trả lại %s → lỗi", (_, notes) => {
    expect(designDecisionInputSchema.safeParse({ approved: false, notes }).success).toBe(false);
  });

  it("trả lại: lý do được bỏ khoảng trắng hai đầu, 2000 ký tự vẫn hợp lệ", () => {
    expect(designDecisionInputSchema.parse({ approved: false, notes: "  Sửa logo  " })).toEqual({
      approved: false,
      notes: "Sửa logo",
    });
    expect(
      designDecisionInputSchema.safeParse({ approved: false, notes: "a".repeat(2000) }).success,
    ).toBe(true);
  });

  it("duyệt: ghi chú tuỳ chọn, rỗng thì bỏ, quá 2000 → lỗi", () => {
    expect(designDecisionInputSchema.parse({ approved: true, notes: "  " })).toEqual({
      approved: true,
      notes: undefined,
    });
    expect(designDecisionInputSchema.parse({ approved: true })).toEqual({
      approved: true,
      notes: undefined,
    });
    expect(
      designDecisionInputSchema.safeParse({ approved: true, notes: "a".repeat(2001) }).success,
    ).toBe(false);
  });
});

describe("DTO", () => {
  it("DTO thiếu trường nullable vẫn parse", () => {
    const parsed = designDtoSchema.parse({
      id: "d1",
      productId: "p1",
      name: "Túi",
      status: "PENDING_REVIEW",
      version: 0,
    });
    expect(parsed.customerId).toBeNull();
    expect(parsed.previewUrl).toBeNull();
    expect(parsed.reviewRequestedAt).toBeNull();
  });
  it("artifact list theo hợp đồng BE", () => {
    expect(designArtifactListSchema.parse(ARTIFACTS)).toHaveLength(5);
  });
});

describe("selectors", () => {
  it("currentSubmission lấy bản mới nhất mỗi role", () => {
    const artifacts = designArtifactListSchema.parse([...ARTIFACTS].reverse());
    const { current, previous } = currentSubmission(artifacts);
    expect(current.map((a) => a.artifactId)).toEqual([
      "0a000000-0000-7000-8000-000000000003",
      "0a000000-0000-7000-8000-000000000004",
      "0a000000-0000-7000-8000-000000000005",
    ]);
    expect(previous.map((a) => a.artifactId)).toEqual([
      "0a000000-0000-7000-8000-000000000001",
      "0a000000-0000-7000-8000-000000000002",
    ]);
  });

  it("currentSubmission: hướng dẫn sản xuất không vào bộ khách gửi, mà vào nhóm hệ thống tạo (bản mới nhất)", () => {
    const artifacts = designArtifactListSchema.parse([
      {
        ...ARTIFACTS[1],
        artifactId: "x",
        role: "PRODUCTION_INSTRUCTION",
        storedAt: "2026-12-01T00:00:00Z",
      },
      ...ARTIFACTS,
    ]);
    const { current, generated, previous } = currentSubmission(artifacts);
    expect(current.map((a) => a.role)).toEqual([
      "CUSTOMER_PREVIEW",
      "PRINT_READY",
      "TECHNICAL_SPEC",
    ]);
    expect(generated.map((a) => a.artifactId)).toEqual(["x"]);
    expect(previous.map((a) => a.artifactId)).not.toContain("x");
  });

  it("isDecidable chỉ PENDING_REVIEW + APPROVE", () => {
    expect(isDecidable({ status: "PENDING_REVIEW" }, canApprove)).toBe(true);
    expect(isDecidable({ status: "PENDING_REVIEW" }, cannot)).toBe(false);
    for (const status of ["DRAFT", "APPROVED", "ARCHIVED"] as const)
      expect(isDecidable({ status }, canApprove)).toBe(false);
  });

  it("allowedReviewActions: Duyệt + Trả lại khi quyết được, còn lại rỗng", () => {
    expect(
      allowedReviewActions({ status: "PENDING_REVIEW" }, canApprove).map((a) => a.code),
    ).toEqual(["approve", "return"]);
    expect(allowedReviewActions({ status: "APPROVED" }, canApprove)).toEqual([]);
    expect(allowedReviewActions({ status: "PENDING_REVIEW" }, cannot)).toEqual([]);
  });

  it("waitingSince theo ngày / giờ / phút", () => {
    const now = new Date("2026-11-20T03:30:00Z");
    expect(waitingSince(PENDING_DESIGN, now)).toBe("chờ 2 ngày");
    expect(waitingSince({ reviewRequestedAt: "2026-11-20T00:00:00Z" }, now)).toBe("chờ 3 giờ");
    expect(waitingSince({ reviewRequestedAt: "2026-11-20T03:25:00Z" }, now)).toBe("chờ 5 phút");
    expect(waitingSince({ reviewRequestedAt: null }, now)).toBeNull();
  });

  it("labelOf: mã lạ của lịch sử cũ hiện nguyên văn", () => {
    expect(labelOf({ APPROVED: "Duyệt" }, "APPROVED")).toBe("Duyệt");
    expect(labelOf({ APPROVED: "Duyệt" }, "SENT_TO_CUSTOMER")).toBe("SENT_TO_CUSTOMER");
  });
});

describe("historyNote (DesignReviewService.java:321, DesignDecisionType.java)", () => {
  it.each([
    ["RETURNED: lý do người gõ", "RETURNED", "  Logo bị mờ ", "Logo bị mờ"],
    [
      "APPROVED kèm ghi chú",
      "APPROVED",
      "Snapshot s, SKU X-1, checksum ab12. In đúng màu",
      "In đúng màu",
    ],
    ["APPROVED không ghi chú", "APPROVED", "Snapshot s, SKU X-1, checksum ab12", null],
    // Seed demo BE (db/demo/V20261124000600__demo_wf02.sql:167): ghi chú duyệt không có tiền tố máy.
    [
      "APPROVED dạng cũ (seed demo)",
      "APPROVED",
      "Đạt: 300 DPI, CMYK, chừa lề an toàn 3 mm",
      "Đạt: 300 DPI, CMYK, chừa lề an toàn 3 mm",
    ],
    ["QUOTE_REQUESTED: chuỗi máy", "QUOTE_REQUESTED", "10 carton(s)", null],
    ["SUBMITTED_FOR_REVIEW: chuỗi máy", "SUBMITTED_FOR_REVIEW", "Layout f51c", null],
    ["không có ghi chú", "RETURNED", null, null],
  ])("%s", (_, decision, notes, expected) => {
    expect(historyNote({ decision, notes })).toBe(expected);
  });
});

describe("historyActor (BO-UX-6)", () => {
  it("no actor → 'Hệ thống'; an actor id is never shown as a UUID piece", () => {
    expect(historyActor(null)).toBe("Hệ thống");
    expect(historyActor("0c000000-0000-4000-8000-000000000001")).toBeNull();
  });
});

describe("SKU riêng do Điều phối nhập (kltn-docs 12 §4.5, chốt lại 2026-12-05)", () => {
  it("điền sẵn phần đầu: SKU quy cách in hoa + '-'", () => {
    expect(customerSkuPrefix(" cup-12oz ")).toBe("CUP-12OZ-");
  });

  it("đúng luật → mã như BE lưu (bỏ khoảng trắng, in hoa)", () => {
    expect(checkCustomerSkuInput("CUP-12OZ", "  cup-12oz-trasen.01 ")).toEqual({
      code: "CUP-12OZ-TRASEN.01",
      problem: null,
    });
  });

  it.each([
    ["", "Nhập SKU riêng của khách để duyệt"],
    ["CUP-12OZ-", "SKU riêng phải bắt đầu bằng CUP-12OZ- và có thêm phần đuôi"],
    ["CUP-12OZ", "SKU riêng phải bắt đầu bằng CUP-12OZ- và có thêm phần đuôi"],
    ["OTHER-01", "SKU riêng phải bắt đầu bằng CUP-12OZ- và có thêm phần đuôi"],
    ["CUP-12OZ-A B", "SKU chỉ gồm chữ, số, dấu - _ ., bắt đầu bằng chữ hoặc số, tối đa 64 ký tự"],
    [
      `CUP-12OZ-${"X".repeat(60)}`,
      "SKU chỉ gồm chữ, số, dấu - _ ., bắt đầu bằng chữ hoặc số, tối đa 64 ký tự",
    ],
  ])("'%s' bị từ chối: %s", (value, message) => {
    expect(checkCustomerSkuInput("CUP-12OZ", value)).toEqual({ code: null, problem: message });
  });

  it("trùng trong cùng lần duyệt tất cả: chỉ mã xuất hiện ≥ 2 lần, bỏ qua ô chưa hợp lệ", () => {
    expect([...duplicatedCustomerSkus(["A-1", null, "A-2", "A-1", null])]).toEqual(["A-1"]);
  });
});
