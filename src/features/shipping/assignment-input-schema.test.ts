/**
 * Form phân xe & tài xế / bỏ phân xe (hợp đồng P2; docs 09 BR-42, BR-49): chỉ chọn xe + tài xế từ danh mục (id), ghi chú tuỳ
 * chọn ≤ 500; bỏ phân xe bắt buộc lý do ≤ 500. Không còn ô giá / biển số / tài xế gõ tự do.
 */
import { describe, expect, it } from "vitest";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";

import { assignmentInputSchema, unassignmentInputSchema } from "./assignment-input-schema";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;
const GOOD = { vehicleId: "veh-1", driverUserId: "drv-1" };

describe("assignmentInputSchema — phân xe & tài xế (BR-42)", () => {
  it("xe và tài xế bắt buộc: thiếu / chỉ khoảng trắng → câu chọn xe / chọn tài xế", () => {
    expect(firstMessage(assignmentInputSchema.safeParse({ ...GOOD, vehicleId: "" }))).toBe(
      MSG.vehicleRequired,
    );
    expect(firstMessage(assignmentInputSchema.safeParse({ ...GOOD, driverUserId: "  " }))).toBe(
      MSG.driverRequired,
    );
  });

  it("ghi chú tuỳ chọn: cắt khoảng trắng, rỗng → vắng (BE không nhận chuỗi rỗng)", () => {
    expect(assignmentInputSchema.parse({ ...GOOD, note: "   " })).toEqual({
      ...GOOD,
      note: undefined,
    });
    expect(assignmentInputSchema.parse({ ...GOOD, note: " Xe chạy sớm " }).note).toBe(
      "Xe chạy sớm",
    );
  });

  it("ghi chú tối đa 500 ký tự", () => {
    const max = SHIPPING_LIMITS.assignmentNoteMax;
    expect(assignmentInputSchema.safeParse({ ...GOOD, note: "a".repeat(max) }).success).toBe(true);
    expect(
      firstMessage(assignmentInputSchema.safeParse({ ...GOOD, note: "a".repeat(max + 1) })),
    ).toBe(MSG.tooLong);
  });

  it("không có ô giá / biển số / tài xế gõ tự do: các trường đó bị bỏ khỏi thân gửi đi", () => {
    const parsed = assignmentInputSchema.parse({
      ...GOOD,
      agreedPrice: "1900000",
      vehiclePlate: "51C-1",
      driverName: "An",
    });
    expect(parsed).toEqual({ ...GOOD, note: undefined });
  });
});

describe("unassignmentInputSchema — bỏ phân xe (BR-49)", () => {
  it("lý do bắt buộc (cắt khoảng trắng)", () => {
    expect(firstMessage(unassignmentInputSchema.safeParse({ reason: "   " }))).toBe(
      MSG.unassignReasonRequired,
    );
    expect(unassignmentInputSchema.parse({ reason: " Xe hỏng " }).reason).toBe("Xe hỏng");
  });

  it("lý do tối đa 500 ký tự", () => {
    const max = SHIPPING_LIMITS.unassignReasonMax;
    expect(unassignmentInputSchema.safeParse({ reason: "a".repeat(max) }).success).toBe(true);
    expect(firstMessage(unassignmentInputSchema.safeParse({ reason: "a".repeat(max + 1) }))).toBe(
      MSG.tooLong,
    );
  });
});
