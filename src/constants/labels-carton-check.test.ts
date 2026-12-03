import { describe, expect, it } from "vitest";

import {
  CARTON_CHECK_ERROR_MESSAGES,
  CARTON_CHECK_HOLD_ERROR_MESSAGES,
  CARTON_CHECK_UI_LABELS,
  CARTON_NOT_CHECKED_MESSAGES,
  CARTON_SPEC_UNMEASURED_MESSAGES,
} from "./labels-carton-check";
import { WAREHOUSE_FLOOR_LABELS } from "./warehouse-floor";

/** Cụm từ của luồng "dán nhãn" cũ — kiểm thùng giờ là một bước: quét LPN + mã nhãn vận chuyển → "đã kiểm". */
const OLD_FLOW = /dán nhãn/i;

/** Gọi hàm nhãn với số mẫu; hàm cần chữ (`toLocaleLowerCase`...) thì thử lại với chữ mẫu. */
function sample(fn: (...args: unknown[]) => unknown): unknown {
  try {
    return fn(1, 1, 1);
  } catch {
    return fn("x", "x", "x");
  }
}

/** Mọi chuỗi (kể cả kết quả của hàm nhãn gọi với số / chữ mẫu) trong một cây hằng. */
function strings(node: unknown): string[] {
  if (typeof node === "string") return [node];
  if (typeof node === "function") return strings(sample(node as (...args: unknown[]) => unknown));
  if (node && typeof node === "object") return Object.values(node).flatMap(strings);
  return [];
}

describe("nhãn kiểm thùng — không còn chữ 'dán nhãn' của luồng cũ", () => {
  it("nhãn giao diện trạm kiểm thùng chỉ còn 'dán nhãn' ở hướng dẫn dán nhãn đã in lên thùng", () => {
    const left = strings(CARTON_CHECK_UI_LABELS).filter((text) => OLD_FLOW.test(text));
    expect(left).toEqual([CARTON_CHECK_UI_LABELS.labels.stickHint]);
  });

  it.each([
    ["lỗi BE", CARTON_CHECK_ERROR_MESSAGES],
    ["lỗi đơn treo", CARTON_CHECK_HOLD_ERROR_MESSAGES],
    ["CARTON_NOT_CHECKED", CARTON_NOT_CHECKED_MESSAGES],
    ["CARTON_SPEC_UNMEASURED", CARTON_SPEC_UNMEASURED_MESSAGES],
    [
      "màn việc của tôi (ca + phiên kiểm đang dở)",
      [WAREHOUSE_FLOOR_LABELS.shift, WAREHOUSE_FLOOR_LABELS.packing],
    ],
  ])("%s không nhắc 'dán nhãn'", (_name, group) => {
    expect(strings(group).filter((text) => OLD_FLOW.test(text))).toEqual([]);
  });

  it("hàng chờ: '<đã quét>/<tổng> đã quét · N đã kiểm'", () => {
    expect(CARTON_CHECK_UI_LABELS.cartonsCell(3, 2, 4)).toBe("3/4 đã quét · 2 đã kiểm");
  });

  it("phiên đã hoàn tất chỉ đọc: 'Đã kiểm đủ thùng — phiên đã hoàn tất.'", () => {
    expect(CARTON_CHECK_UI_LABELS.notice.readOnlyDone).toBe(
      "Đã kiểm đủ thùng — phiên đã hoàn tất.",
    );
  });
});
