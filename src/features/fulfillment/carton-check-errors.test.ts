import { describe, expect, it } from "vitest";
import { ZodError } from "zod";

import {
  CARTON_CHECK_ERROR_MESSAGES as MSG,
  CARTON_LABEL_SCAN_DETAIL_MESSAGES as DETAIL,
  CARTON_LABEL_SCAN_ERROR_MESSAGES as LABEL_MSG,
  CARTON_CHECK_HOLD_ERROR_MESSAGES,
  CARTON_CHECK_FIELD_MESSAGES,
  CARTON_CHECK_INVALID_RESPONSE_MESSAGE,
  CARTON_NOT_CHECKED_MESSAGES,
  CARTON_SPEC_UNMEASURED_MESSAGES,
  FULFILLMENT_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { cartonCheckErrorMessage, isStaleCartonCheckError } from "./carton-check-errors";

const apiError = (status: number, code: string, fieldErrors?: Record<string, string>) =>
  new ApiError(status, code, "English message", fieldErrors);

describe("cartonCheckErrorMessage — mã lỗi BE 4C-6 → câu tiếng Việt", () => {
  it.each(Object.keys(MSG) as (keyof typeof MSG)[])(
    "%s có câu riêng, không hiện message tiếng Anh của BE",
    (code) => {
      const message = cartonCheckErrorMessage(apiError(409, code));
      expect(message).toBe(MSG[code]);
      expect(message).not.toContain("English");
    },
  );

  it("CARTON_NOT_IN_TASK: LPN lạ / của đơn khác → từ chối, báo quản lý kho kiểm lại phần lấy hàng (docs 08 §4.2)", () => {
    const message = cartonCheckErrorMessage(apiError(409, "CARTON_NOT_IN_TASK"));
    expect(message).toMatch(/không thuộc/);
    expect(message).toMatch(/quản lý kho/);
  });

  it("PACKING_TAKEN: nêu tên người đang kiểm khi biết; không biết thì câu chung", () => {
    expect(
      cartonCheckErrorMessage(apiError(409, "PACKING_TAKEN"), { starterName: "Hoàng Anh Tuấn" }),
    ).toBe(UI_LABELS.cartonCheck.notice.takenTitle("Hoàng Anh Tuấn"));
    expect(cartonCheckErrorMessage(apiError(409, "PACKING_TAKEN"))).toBe(MSG.PACKING_TAKEN);
  });

  it("PACKING_NOT_READY: chưa lấy xong / thùng còn ở khu chờ xuất (BR-01)", () => {
    expect(cartonCheckErrorMessage(apiError(409, "PACKING_NOT_READY"))).toMatch(/khu chờ xuất/);
  });

  it("PACKING_INCOMPLETE / PACK_PARTIAL_NOT_ALLOWED / PACK_NOTHING_TO_SHIP: ba câu khác nhau", () => {
    const messages = ["PACKING_INCOMPLETE", "PACK_PARTIAL_NOT_ALLOWED", "PACK_NOTHING_TO_SHIP"].map(
      (code) => cartonCheckErrorMessage(apiError(409, code)),
    );
    expect(new Set(messages).size).toBe(3);
    expect(MSG.PACK_PARTIAL_NOT_ALLOWED).toMatch(/Sale/);
  });

  it("CARTON_NOT_CHECKED đổi nghĩa theo thao tác: dán nhãn / in / in lại", () => {
    const error = apiError(409, "CARTON_NOT_CHECKED");
    expect(cartonCheckErrorMessage(error, { context: "label" })).toBe(
      CARTON_NOT_CHECKED_MESSAGES.label,
    );
    expect(cartonCheckErrorMessage(error, { context: "print" })).toBe(
      CARTON_NOT_CHECKED_MESSAGES.print,
    );
    expect(cartonCheckErrorMessage(error, { context: "reprint" })).toBe(
      CARTON_NOT_CHECKED_MESSAGES.reprint,
    );
    expect(cartonCheckErrorMessage(error)).toBe(CARTON_NOT_CHECKED_MESSAGES.generic);
  });

  it("CARTON_SPEC_UNMEASURED nêu các SKU BE trả trong fieldErrors (BR-07)", () => {
    const error = new ApiError(
      422,
      "CARTON_SPEC_UNMEASURED",
      "English",
      { sku: "MUG-WHT-11" },
      undefined,
      undefined,
      [
        { field: "sku", message: "MUG-WHT-11", code: "CartonSpecUnmeasured" },
        { field: "sku", message: "TEE-BLK-M", code: "CartonSpecUnmeasured" },
      ],
    );
    expect(cartonCheckErrorMessage(error)).toBe(
      CARTON_SPEC_UNMEASURED_MESSAGES.withSkus("MUG-WHT-11, TEE-BLK-M"),
    );
    expect(cartonCheckErrorMessage(apiError(422, "CARTON_SPEC_UNMEASURED"))).toBe(
      CARTON_SPEC_UNMEASURED_MESSAGES.generic,
    );
  });

  it("VALIDATION_FAILED: câu theo field BE nêu đầu tiên mà FE biết; không biết thì câu chung", () => {
    expect(cartonCheckErrorMessage(apiError(400, "VALIDATION_FAILED", { note: "required" }))).toBe(
      CARTON_CHECK_FIELD_MESSAGES.noteRequired,
    );
    expect(cartonCheckErrorMessage(apiError(400, "VALIDATION_FAILED", { other: "x" }))).toBe(
      FULFILLMENT_ERROR_MESSAGES.VALIDATION_FAILED,
    );
  });

  it("mã chung của hệ thống, phản hồi sai hợp đồng và lỗi lạ", () => {
    expect(cartonCheckErrorMessage(apiError(403, "FORBIDDEN"))).toBe(
      FULFILLMENT_ERROR_MESSAGES.FORBIDDEN,
    );
    expect(cartonCheckErrorMessage(apiError(0, "NETWORK_ERROR"))).toBe(
      FULFILLMENT_ERROR_MESSAGES.NETWORK_ERROR,
    );
    expect(cartonCheckErrorMessage(apiError(409, "PICK_TASK_STATE_CONFLICT"))).toBe(
      FULFILLMENT_ERROR_MESSAGES.stale,
    );
    expect(cartonCheckErrorMessage(new ZodError([]))).toBe(CARTON_CHECK_INVALID_RESPONSE_MESSAGE);
    expect(cartonCheckErrorMessage(new Error("x"))).toBe(FULFILLMENT_ERROR_MESSAGES.generic);
    expect(cartonCheckErrorMessage(apiError(500, "SOMETHING_NEW"))).toBe(
      FULFILLMENT_ERROR_MESSAGES.generic,
    );
  });
});

describe("isStaleCartonCheckError — phiên đã đổi ở nơi khác → tải lại", () => {
  it("mã trạng thái / xung đột của trạm và của task → cũ; lỗi nhập liệu → không", () => {
    for (const code of [
      "PACKING_NOT_READY",
      "PACKING_TAKEN",
      "PACK_STATE_CONFLICT",
      "CARTON_NOT_CHECKED",
      "PACKAGE_SHIPPED",
      "PACKING_INCOMPLETE",
      "PACK_NOTHING_TO_SHIP",
      "ORDER_CANCELLED",
      "PICK_TASK_STATE_CONFLICT",
    ]) {
      expect(isStaleCartonCheckError(apiError(409, code))).toBe(true);
    }
    expect(isStaleCartonCheckError(apiError(400, "VALIDATION_FAILED"))).toBe(false);
    expect(isStaleCartonCheckError(apiError(409, "CARTON_NOT_IN_TASK"))).toBe(false);
  });

  it("phản hồi sai hợp đồng (ZodError): BE có thể đã ghi → tải lại; lỗi lạ khác → không", () => {
    expect(isStaleCartonCheckError(new ZodError([]))).toBe(true);
    expect(isStaleCartonCheckError(new Error("x"))).toBe(false);
  });
});

describe("PACK_ORDER_ON_HOLD (WF4-K2) — câu theo lý do treo, nói ai gỡ", () => {
  const held = (details?: Record<string, unknown>) =>
    new ApiError(
      409,
      "PACK_ORDER_ON_HOLD",
      "English message",
      undefined,
      undefined,
      undefined,
      undefined,
      details,
    );

  it.each(
    Object.keys(
      CARTON_CHECK_HOLD_ERROR_MESSAGES,
    ) as (keyof typeof CARTON_CHECK_HOLD_ERROR_MESSAGES)[],
  )("details.holdReason = %s → câu riêng của lý do đó", (reason) => {
    expect(cartonCheckErrorMessage(held({ holdReason: reason }))).toBe(
      CARTON_CHECK_HOLD_ERROR_MESSAGES[reason],
    );
  });

  it("ADDRESS và PAYMENT là hai câu khác nhau, đều nói Sale gỡ treo", () => {
    const address = cartonCheckErrorMessage(held({ holdReason: "ADDRESS" }));
    const payment = cartonCheckErrorMessage(held({ holdReason: "PAYMENT" }));
    expect(address).not.toBe(payment);
    expect(address).toMatch(/Sale/);
    expect(payment).toMatch(/Sale/);
  });

  it("lý do lạ hoặc BE không gửi details → câu chung, không câu PACK_STATE_CONFLICT", () => {
    expect(cartonCheckErrorMessage(held({ holdReason: "NEW_REASON" }))).toBe(
      MSG.PACK_ORDER_ON_HOLD,
    );
    expect(cartonCheckErrorMessage(held())).toBe(MSG.PACK_ORDER_ON_HOLD);
    expect(MSG.PACK_ORDER_ON_HOLD).not.toBe(MSG.PACK_STATE_CONFLICT);
  });

  it("là lỗi 'phiên đã đổi' → tải lại phiên để hiện banner treo", () => {
    expect(isStaleCartonCheckError(held({ holdReason: "ADDRESS" }))).toBe(true);
  });
});

describe("cartonCheckErrorMessage — lỗi quét nhãn vận chuyển (SPEC 02/12 §1.2)", () => {
  const withDetails = (code: string, details: Record<string, unknown>) =>
    new ApiError(409, code, "English", undefined, undefined, undefined, undefined, details);

  it.each(Object.keys(LABEL_MSG) as (keyof typeof LABEL_MSG)[])("%s có câu riêng", (code) => {
    expect(cartonCheckErrorMessage(apiError(409, code))).toBe(LABEL_MSG[code]);
  });

  it("LABEL_VOIDED nêu phiên bản nhãn cũ (đọc từ mã vừa quét) và phiên bản mới (details)", () => {
    const error = withDetails("LABEL_VOIDED", { currentVersion: 2 });
    expect(cartonCheckErrorMessage(error, { scannedLabelCode: "SO-1-C3-V1" })).toBe(
      "Nhãn cũ (v1). Dùng nhãn mới v2, bóc nhãn cũ.",
    );
    expect(cartonCheckErrorMessage(error)).toBe(DETAIL.LABEL_VOIDED.withCurrent("2"));
    expect(cartonCheckErrorMessage(apiError(409, "LABEL_VOIDED"))).toBe(
      DETAIL.LABEL_VOIDED.generic,
    );
  });

  it("LABEL_NOT_FOR_CARTON nêu LPN của thùng có nhãn đó; thiếu details → 'Nhãn của thùng khác.'", () => {
    expect(cartonCheckErrorMessage(withDetails("LABEL_NOT_FOR_CARTON", { lpn: "LPN-7" }))).toBe(
      "Nhãn của thùng khác (thùng LPN-7).",
    );
    expect(cartonCheckErrorMessage(apiError(409, "LABEL_NOT_FOR_CARTON"))).toBe(
      "Nhãn của thùng khác.",
    );
  });

  it.each([
    ["LABEL_REPRINT_NEEDED", "Thùng này cần in lại nhãn"],
    ["LPN_NOT_SCANNED_FIRST", "Hãy quét LPN trước"],
    ["LABEL_CARTON_REMOVED", "Thùng đã loại"],
    ["PACKING_SESSION_COMPLETED", "Phiên kiểm đã xong — quét nhãn mới khi xếp xe"],
    ["PACK_STATE_CONFLICT", "Phiên kiểm thùng đã đổi, chưa làm được. Đã tải lại."],
  ])("%s → câu tiếng Việt ngắn, không lộ chữ Anh của BE", (code, text) => {
    const message = cartonCheckErrorMessage(apiError(409, code));
    expect(message).toBe(text);
    expect(message).not.toBe("English message");
  });

  it("LABEL_REPRINT_NEEDED / PACKING_SESSION_COMPLETED → tải lại phiên", () => {
    for (const code of ["LABEL_REPRINT_NEEDED", "PACKING_SESSION_COMPLETED"]) {
      expect(isStaleCartonCheckError(apiError(409, code))).toBe(true);
    }
  });

  it("nhãn đã loại / thùng chưa có nhãn / nhãn cũ là lỗi 'phiên đã đổi' → tải lại phiên", () => {
    for (const code of ["LABEL_VOIDED", "LABEL_CARTON_REMOVED", "LABEL_NOT_PRINTED"]) {
      expect(isStaleCartonCheckError(apiError(409, code))).toBe(true);
    }
  });
});
