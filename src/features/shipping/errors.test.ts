import { describe, expect, it } from "vitest";

import { SHIPPING_ERROR_MESSAGES, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  handoverRefusalOf,
  isScanQueueFatal,
  isStaleLoadError,
  isTransientError,
  shipmentCodeOf,
  shippingErrorMessage,
  unloadErrorMessage,
  wrongVehicleOf,
} from "./errors";

const err = (code: string, status = 409, fieldErrors?: Record<string, string>) =>
  new ApiError(status, code, "en", fieldErrors);

describe("shippingErrorMessage — mọi mã lỗi BE có câu tiếng Việt", () => {
  it("mọi mã khai báo đều ra đúng câu của mã đó", () => {
    for (const [code, message] of Object.entries(SHIPPING_ERROR_MESSAGES)) {
      if (code === "generic" || code === "shipmentRefused") continue;
      expect(shippingErrorMessage(err(code))).toBe(message);
    }
  });

  it("phủ các mã BE mà màn bàn giao / phân xe & tài xế (hợp đồng P2) xử lý", () => {
    const required = [
      "HANDOVER_NOT_SIGNED",
      "LOAD_NOT_FOUND",
      "PACKAGE_NOT_FOUND",
      "PACKAGE_NOT_IN_LOAD",
      "PACKAGE_ALREADY_LOADED",
      "PACKAGE_NOT_READY",
      "PACKAGE_UNLOAD_PENDING",
      "LOAD_NOT_FULLY_LOADED",
      "LOAD_EMPTY",
      "OPTIMISTIC_LOCK",
      "INVALID_LOAD_TRANSITION",
      "INVALID_LOAD_PLAN_TRANSITION",
      "LOAD_UNLOAD_PENDING",
      "LOAD_HANDOVER_BLOCKED",
      "WAYBILL_CHECK_DIGIT_INVALID",
      // Phân xe & tài xế (hợp đồng P2, BR-23, BR-49)
      "LOAD_VEHICLE_NOT_ELIGIBLE",
      "LOAD_DRIVER_NOT_ELIGIBLE",
      "LOAD_VEHICLE_BUSY",
      "LOAD_DRIVER_BUSY",
      "LOAD_NOT_ASSIGNED",
      // Mốc hành trình (BE #569, docs 09 §4.5)
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      "TRACKING_MILESTONE_ALREADY_RECORDED",
      "ORDER_BALANCE_NOT_PAID",
      "ORDER_INVALID_TRANSITION",
      "ORDER_CANCELLED",
      // Ghi tay kết quả giao: thời điểm giao + sửa tay (docs 09 §4.3 bước 2, 5)
      "SHIPMENT_DELIVERY_TIME_IN_FUTURE",
      "SHIPMENT_DELIVERY_TIME_BEFORE_HANDOVER",
      // WF-05 audit r2 M-8: giao lại sau lần giao thất bại, thời điểm trước lần thất bại
      "SHIPMENT_DELIVERY_TIME_BEFORE_FAILURE",
      "ORDER_DELIVERY_NOT_CORRECTABLE",
      "SHIPMENT_STATE_CONFLICT",
    ];
    for (const code of required) {
      expect(SHIPPING_ERROR_MESSAGES).toHaveProperty(code);
      // Câu tiếng Việt thật, không rơi vào câu chung và không lộ message tiếng Anh của BE
      const message = shippingErrorMessage(err(code));
      expect(message).not.toBe(SHIPPING_ERROR_MESSAGES.generic);
      expect(message).not.toBe("en");
    }
  });

  it("mã của chuyến gửi thùng / lệnh chuyển kho / nhập vận đơn đã bỏ → coi như mã lạ (câu chung)", () => {
    for (const code of [
      "LABEL_OUTDATED",
      "PACKAGE_OTHER_CARRIER",
      "TRANSFER_NOT_PACKED",
      "WAYBILL_DUPLICATE",
      "WAYBILL_IMPORT_INVALID_FILE",
    ]) {
      expect(SHIPPING_ERROR_MESSAGES).not.toHaveProperty(code);
      expect(shippingErrorMessage(err(code))).toBe(SHIPPING_ERROR_MESSAGES.generic);
    }
  });

  it("BE nêu tên lô → câu có tiền tố 'Lô <mã>'", () => {
    const message = shippingErrorMessage(
      err("ORDER_BALANCE_NOT_PAID", 409, { shipmentCode: "SO-1-S2" }),
    );
    expect(message).toBe(`Lô SO-1-S2: ${SHIPPING_ERROR_MESSAGES.ORDER_BALANCE_NOT_PAID}`);
  });

  it("mã chưa biết nhưng BE nêu tên lô (lô xung đột, vượt số lượng…) → vẫn 'Lô X' + lý do chung", () => {
    for (const code of ["ORDER_SHIPMENT_CONFLICT", "ORDER_SHIPMENT_QUANTITY_EXCEEDED"]) {
      expect(shippingErrorMessage(err(code, 409, { shipmentCode: "SO-9-S1" }))).toBe(
        `Lô SO-9-S1: ${SHIPPING_ERROR_MESSAGES.shipmentRefused}`,
      );
    }
  });

  it("BE #569: mã lỗi mốc hành trình có câu tiếng Việt và làm chuyến cũ tải lại; mã tích hợp hãng đã bỏ không còn câu riêng", () => {
    for (const code of [
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      "TRACKING_MILESTONE_ALREADY_RECORDED",
    ]) {
      expect(shippingErrorMessage(err(code))).not.toBe(SHIPPING_ERROR_MESSAGES.generic);
      expect(isStaleLoadError(err(code))).toBe(true);
    }
    for (const code of [
      "CARRIER_BOOKING_FAILED",
      "CARRIER_CANCEL_REFUSED",
      "CARRIER_BOOKS_THROUGH_API",
      "FREIGHT_OVERRUN_APPROVAL_REQUIRED",
    ]) {
      expect(shippingErrorMessage(err(code))).toBe(SHIPPING_ERROR_MESSAGES.generic);
    }
  });

  it("mã lạ hoặc lỗi không phải ApiError → câu chung, không lộ message tiếng Anh của BE", () => {
    expect(shippingErrorMessage(err("SOMETHING_NEW"))).toBe(SHIPPING_ERROR_MESSAGES.generic);
    expect(shippingErrorMessage(new Error("boom"))).toBe(SHIPPING_ERROR_MESSAGES.generic);
    expect(shippingErrorMessage(err("hasOwnProperty"))).toBe(SHIPPING_ERROR_MESSAGES.generic);
  });
});

describe("phân loại lỗi", () => {
  it("mã báo dữ liệu đã cũ → tải lại; mã khác thì không", () => {
    for (const code of [
      "INVALID_LOAD_TRANSITION",
      "OPTIMISTIC_LOCK",
      "LOAD_NOT_FULLY_LOADED",
      "SHIPMENT_ON_ANOTHER_LOAD",
      "PACKAGE_NOT_READY",
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      "TRACKING_MILESTONE_ALREADY_RECORDED",
      "LOAD_NOT_ASSIGNED",
      "LOAD_DRIVER_NOT_ELIGIBLE",
    ]) {
      expect(isStaleLoadError(err(code))).toBe(true);
    }
    for (const code of [
      "PACKAGE_NOT_IN_LOAD",
      "HANDOVER_NOT_SIGNED",
      "LOAD_HANDOVER_BLOCKED",
      "LOAD_VEHICLE_BUSY",
      "LOAD_DRIVER_BUSY",
    ]) {
      expect(isStaleLoadError(err(code))).toBe(false);
    }
    expect(isStaleLoadError(new Error("x"))).toBe(false);
  });

  it("lỗi tạm thời (mất mạng, 5xx, sai hợp đồng) → giữ scanId; 4xx là câu trả lời dứt khoát", () => {
    expect(isTransientError(err("NETWORK_ERROR", 0))).toBe(true);
    expect(isTransientError(err("HTTP_503", 503))).toBe(true);
    expect(isTransientError(new Error("zod"))).toBe(true);
    expect(isTransientError(err("PACKAGE_NOT_IN_LOAD", 409))).toBe(false);
    expect(isTransientError(err("PACKAGE_NOT_FOUND", 404))).toBe(false);
  });

  it("lỗi làm mọi mã sau chắc chắn thất bại → dừng hàng đợi quét", () => {
    expect(isScanQueueFatal(err("INVALID_LOAD_TRANSITION"))).toBe(true);
    expect(isScanQueueFatal(err("X", 403))).toBe(true);
    expect(isScanQueueFatal(err("NETWORK_ERROR", 0))).toBe(true);
    expect(isScanQueueFatal(err("PACKAGE_NOT_IN_LOAD"))).toBe(false);
  });
});

describe("handoverRefusalOf — lô chặn bàn giao", () => {
  it("chưa thanh toán / đang giữ có tên lô → dữ liệu để đánh dấu lô, kèm câu có tiền tố 'Lô'", () => {
    const unpaid = handoverRefusalOf(
      err("ORDER_BALANCE_NOT_PAID", 409, { shipmentCode: "SO-1-S1" }),
    );
    expect(unpaid).toEqual({
      code: "ORDER_BALANCE_NOT_PAID",
      shipmentCode: "SO-1-S1",
      message: `Lô SO-1-S1: ${SHIPPING_ERROR_MESSAGES.ORDER_BALANCE_NOT_PAID}`,
    });
    expect(
      handoverRefusalOf(err("ORDER_INVALID_TRANSITION", 409, { shipmentCode: "S" })),
    ).toBeDefined();
  });

  it("không còn cờ in lại nhãn (COD đã bỏ)", () => {
    const refusal = handoverRefusalOf(err("ORDER_CANCELLED", 409, { shipmentCode: "SO-9-S1" }));
    expect(refusal).not.toHaveProperty("reprintLabel");
    expect(refusal?.message).toBe(`Lô SO-9-S1: ${SHIPPING_ERROR_MESSAGES.ORDER_CANCELLED}`);
  });

  it("mã chưa biết có tên lô → vẫn đánh dấu lô với lý do chung", () => {
    const refusal = handoverRefusalOf(err("ORDER_SHIPMENT_CONFLICT", 409, { shipmentCode: "S9" }));
    expect(refusal?.message).toBe(`Lô S9: ${SHIPPING_ERROR_MESSAGES.shipmentRefused}`);
  });

  it("không nêu tên lô hoặc lỗi khác → không đánh dấu lô nào", () => {
    expect(handoverRefusalOf(err("ORDER_BALANCE_NOT_PAID"))).toBeUndefined();
    expect(handoverRefusalOf(err("OPTIMISTIC_LOCK"))).toBeUndefined();
    expect(handoverRefusalOf(new Error("x"))).toBeUndefined();
    expect(shipmentCodeOf(new Error("x"))).toBeUndefined();
  });
});

describe("ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED (BE PR #150) — bàn giao", () => {
  it("câu tiếng Việt: nhờ Sale bật giao một phần trên đơn", () => {
    expect(shippingErrorMessage(err("ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED"))).toBe(
      SHIPPING_ERROR_MESSAGES.ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED,
    );
    expect(SHIPPING_ERROR_MESSAGES.ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED).toContain(
      "Cho phép giao một phần",
    );
  });

  it("bàn giao nêu tên lô → có tiền tố 'Lô <mã>' và đánh dấu đúng lô bị chặn", () => {
    const error = err("ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED", 409, { shipmentCode: "SO-1-S2" });
    expect(shippingErrorMessage(error)).toBe(
      `Lô SO-1-S2: ${SHIPPING_ERROR_MESSAGES.ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED}`,
    );
    expect(handoverRefusalOf(error)).toMatchObject({
      code: "ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED",
      shipmentCode: "SO-1-S2",
    });
  });
});

describe("chuyến là một xe của kế hoạch", () => {
  it("quét thùng của xe khác: câu nêu số xe và mã chuyến của xe đúng", () => {
    const error = err("PACKAGE_NOT_IN_LOAD", 409, { vehicleSeq: "2", loadCode: "LD-F002" });
    expect(wrongVehicleOf(error)).toEqual({ seq: "2", loadCode: "LD-F002" });
    expect(shippingErrorMessage(error)).toBe(
      "Thùng này thuộc xe số 2 (LD-F002) — không xếp lên xe này.",
    );
  });

  it("BE bỏ loadCode nhưng gửi vehicleSeq → vẫn nêu số xe (không kèm mã chuyến)", () => {
    const error = err("PACKAGE_NOT_IN_LOAD", 409, { vehicleSeq: "3" });
    expect(wrongVehicleOf(error)).toEqual({ seq: "3", loadCode: undefined });
    expect(shippingErrorMessage(error)).toBe("Thùng này thuộc xe số 3 — không xếp lên xe này.");
  });

  it("PACKAGE_NOT_IN_LOAD thiếu vehicleSeq → câu chung (kể cả khi chỉ có loadCode); mã khác không bao giờ thành 'sai xe'", () => {
    expect(wrongVehicleOf(err("PACKAGE_NOT_IN_LOAD"))).toBeUndefined();
    expect(wrongVehicleOf(err("PACKAGE_NOT_IN_LOAD", 409, { loadCode: "LD-1" }))).toBeUndefined();
    expect(shippingErrorMessage(err("PACKAGE_NOT_IN_LOAD"))).toBe(
      SHIPPING_ERROR_MESSAGES.PACKAGE_NOT_IN_LOAD,
    );
    expect(
      wrongVehicleOf(err("PACKAGE_ALREADY_LOADED", 409, { vehicleSeq: "2", loadCode: "X" })),
    ).toBeUndefined();
    expect(wrongVehicleOf(new Error("x"))).toBeUndefined();
  });

  it("dỡ thùng: PACKAGE_NOT_IN_LOAD nghĩa là thùng không nằm trong danh sách cần dỡ; mã khác dùng câu chung", () => {
    expect(unloadErrorMessage(err("PACKAGE_NOT_IN_LOAD"))).toBe(
      UI_LABELS.shipping.ftl.unload.notPending,
    );
    expect(unloadErrorMessage(err("PACKAGE_NOT_FOUND", 404))).toBe(
      SHIPPING_ERROR_MESSAGES.PACKAGE_NOT_FOUND,
    );
  });

  it("bàn giao: LOAD_UNLOAD_PENDING / INVALID_LOAD_PLAN_TRANSITION là dữ liệu cũ → tải lại; không nêu lô nên không đánh dấu lô", () => {
    expect(isStaleLoadError(err("LOAD_UNLOAD_PENDING"))).toBe(true);
    expect(isStaleLoadError(err("INVALID_LOAD_PLAN_TRANSITION"))).toBe(true);
    expect(handoverRefusalOf(err("LOAD_UNLOAD_PENDING"))).toBeUndefined();
  });
});

describe("WF-05 G1 — recording an outcome on a shipment closed as lost", () => {
  it("ORDER_SHIPMENT_INVALID_TRANSITION has its Vietnamese sentence", () => {
    expect(SHIPPING_ERROR_MESSAGES.ORDER_SHIPMENT_INVALID_TRANSITION).toMatch(/đóng phần thất lạc/);
  });
});

describe("mục 6 — lỗi nhãn vận chuyển khi xếp xe / bàn giao (SPEC 02/12 §1.2, §1.5)", () => {
  const withDetails = (code: string, details: Record<string, unknown>) =>
    new ApiError(409, code, "English", undefined, undefined, undefined, undefined, details);

  it("LPN quét lên xe → 'Đây là mã LPN. Quét mã trên nhãn vận chuyển.'", () => {
    expect(shippingErrorMessage(new ApiError(409, "LOAD_SCAN_NEEDS_SHIPPING_LABEL", "x"))).toBe(
      "Đây là mã LPN. Quét mã trên nhãn vận chuyển.",
    );
  });

  it("nhãn cũ, thùng nhãn kiểu cũ, thùng đã loại", () => {
    expect(
      shippingErrorMessage(withDetails("LABEL_VOIDED", { currentVersion: 3 }), "SO-1-C1-V2"),
    ).toBe("Nhãn cũ (v2). Dùng nhãn mới v3, bóc nhãn cũ.");
    // SPEC 04/12/2026: bộ chứng từ / bàn giao bị chặn khi còn thùng cần in lại nhãn — nêu số thùng khi BE gửi mã nhãn
    expect(shippingErrorMessage(new ApiError(409, "LABEL_REPRINT_NEEDED", "x"))).toBe(
      "Còn thùng cần in lại nhãn.",
    );
    expect(
      shippingErrorMessage(withDetails("LABEL_REPRINT_NEEDED", { labelCodes: ["SO-1-C1-V2"] })),
    ).toBe("Còn 1 thùng cần in lại nhãn: SO-1-C1-V2");
    expect(shippingErrorMessage(new ApiError(409, "LABEL_CARTON_REMOVED", "x"))).toBe(
      "Nhãn của thùng đã loại.",
    );
  });

  it("bàn giao: HANDOVER_LABEL_RESCAN_NEEDED nêu số thùng và danh sách mã nhãn", () => {
    expect(
      shippingErrorMessage(
        withDetails("HANDOVER_LABEL_RESCAN_NEEDED", { labelCodes: ["SO-1-C1-V2", "SO-1-C2-V2"] }),
      ),
    ).toBe("Còn 2 thùng in lại nhãn chưa quét trên xe: SO-1-C1-V2, SO-1-C2-V2");
  });

  it("bộ chứng từ bàn giao + gỡ lô khỏi xe: câu tiếng Việt ngắn theo mã BE (SPEC §6.4)", () => {
    const say = (code: string) => shippingErrorMessage(new ApiError(409, code, "x"));
    expect(say("LOAD_NOT_ASSIGNED")).toMatch(/chưa phân xe & tài xế/);
    expect(say("LOAD_DRIVER_NOT_ELIGIBLE")).toMatch(/Tài xế không còn hợp lệ/);
    expect(say("LOAD_DOCUMENTS_NOT_PRINTED")).toBe("Chưa in bộ chứng từ bàn giao.");
    expect(say("LOAD_DOCUMENTS_OUTDATED")).toBe("Chuyến đã đổi sau lần in. In lại bộ chứng từ.");
    expect(say("LOAD_DOCUMENTS_NOT_CONFIRMED")).toBe("Chưa tick đủ chứng từ.");
    expect(say("LOAD_REMOVAL_SPLITS_SHIPMENT")).toMatch(/xe khác/);
    expect(say("LOAD_PLAN_RELAYOUT_INCOMPLETE")).toMatch(/Sơ đồ tính lại/);
  });
});

describe("shippingErrorMessage — xe / tài xế bận (BR-49, hợp đồng P2)", () => {
  const busy = (code: string, details?: Record<string, unknown>) =>
    new ApiError(409, code, "en", undefined, undefined, undefined, undefined, details);

  it("BE gửi mã chuyến đang giữ (`details.loadCode`) → câu nêu đúng chuyến", () => {
    expect(
      shippingErrorMessage(busy("LOAD_VEHICLE_BUSY", { loadCode: "SFC-HAN-261211-002-5" })),
    ).toBe("Xe đang ở chuyến SFC-HAN-261211-002-5 — chọn xe khác.");
    expect(
      shippingErrorMessage(busy("LOAD_DRIVER_BUSY", { loadCode: "SFC-HAN-261211-002-5" })),
    ).toBe("Tài xế đang ở chuyến SFC-HAN-261211-002-5 — chọn tài xế khác.");
  });

  it("không có mã chuyến → câu chung của mã, không lộ câu tiếng Anh", () => {
    expect(shippingErrorMessage(busy("LOAD_VEHICLE_BUSY"))).toBe(
      SHIPPING_ERROR_MESSAGES.LOAD_VEHICLE_BUSY,
    );
    expect(shippingErrorMessage(busy("LOAD_DRIVER_BUSY", { loadCode: 7 }))).toBe(
      "Tài xế đang ở chuyến 7 — chọn tài xế khác.",
    );
  });
});
