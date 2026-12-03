/**
 * L8 (LUONG-VA-LOI §3): thanh tiến trình theo việc thật — mỗi trạng thái BE tô đúng bước; nhánh rẽ giữ các bước đã qua
 * (theo `statusBeforeHold`, không thì theo mốc thời gian) và chen trạng thái hiện tại vào đúng chỗ.
 */
import { describe, expect, it } from "vitest";

import { ORDER_LIFECYCLE_STEP_LABELS } from "@/constants";

import { orderLifecycle } from "./order-lifecycle-steps";

import type { OrderLifecycleInput } from "./order-lifecycle-steps";

const base: OrderLifecycleInput = {
  status: "Draft",
  statusBeforeHold: null,
  holdReason: null,
  releasedAt: null,
  packedAt: null,
  firstLabeledAt: null,
  shippedAt: null,
  deliveredAt: null,
};
const at = (patch: Partial<OrderLifecycleInput>) => orderLifecycle({ ...base, ...patch });
const STEPS = [...ORDER_LIFECYCLE_STEP_LABELS];

describe("orderLifecycle — trạng thái thẳng (bảng §3)", () => {
  it.each([
    ["Draft", "Chờ ký hợp đồng"],
    ["Pending Contract", "Chờ ký hợp đồng"],
    ["Pending Payment", "Chờ thanh toán"],
    ["Confirmed", "Đã xác nhận"],
    ["Awaiting Stock", "Chờ hàng / đang sản xuất"],
    ["In Production", "Chờ hàng / đang sản xuất"],
    // READY_TO_FULFILL = đã có lệnh xuất kho, không phải "sẵn sàng xuất kho"
    ["Ready to Fulfill", "Đã xuất kho"],
    ["Picking", "Lấy hàng & kiểm thùng"],
    ["Packed", "Lấy hàng & kiểm thùng"],
    // Giao một phần: vào ngay khi trạm kiểm thùng xong một phần, có thể chưa bàn giao gì
    ["Partially Fulfilled", "Lấy hàng & kiểm thùng"],
    ["Shipped", "Đang vận chuyển"],
    ["Delivered", "Đã giao"],
    ["Completed", "Hoàn tất"],
  ] as const)("%s → bước '%s'", (status, step) => {
    const flow = at({ status });
    expect(flow.steps).toEqual(STEPS);
    expect(flow.steps[flow.current]).toBe(step);
  });

  it("Đã đóng: mọi bước đã qua", () => {
    expect(at({ status: "Closed" })).toEqual({ steps: STEPS, current: STEPS.length });
  });

  it("trạng thái lạ: không đoán bước", () => {
    expect(at({ status: "UNKNOWN" }).current).toBe(-1);
  });
});

describe("orderLifecycle — nhánh rẽ giữ các bước đã qua", () => {
  it.each([
    // [tên ca, đầu vào, nhãn nhánh, số bước đã qua trước nhánh]
    ["tạm giữ lúc đã đóng gói", { status: "On Hold", statusBeforeHold: "Packed" }, "Tạm giữ", 5],
    ["tạm giữ lúc đã xác nhận", { status: "On Hold", statusBeforeHold: "Confirmed" }, "Tạm giữ", 2],
    ["giữ công nợ lúc ký", { status: "On Hold", holdReason: "CREDIT" }, "Tạm giữ", 1],
    [
      "giữ vì giao thất bại (từ giao một phần)",
      { status: "On Hold", statusBeforeHold: "Partially Fulfilled" },
      "Tạm giữ",
      5,
    ],
    [
      "giao thất bại",
      { status: "Delivery Failed", shippedAt: "2026-12-01T00:00:00Z" },
      "Giao thất bại",
      7,
    ],
    [
      "huỷ sau khi xuất kho",
      { status: "Cancelled", releasedAt: "2026-12-01T00:00:00Z" },
      "Đã huỷ",
      5,
    ],
    ["huỷ trước khi xuất kho", { status: "Cancelled" }, "Đã huỷ", 0],
    [
      "trả hàng sau khi giao",
      { status: "Returned", deliveredAt: "2026-12-02T00:00:00Z" },
      "Đã nhận hàng trả",
      8,
    ],
  ] as const)("%s", (_name, patch, label, passed) => {
    const flow = at(patch as Partial<OrderLifecycleInput>);
    expect(flow.current).toBe(passed);
    expect(flow.steps[passed]).toBe(label);
    // Các bước trước nhánh giữ nguyên thứ tự; các bước sau vẫn còn trên thanh
    expect(flow.steps.slice(0, passed)).toEqual(STEPS.slice(0, passed));
    expect(flow.steps.slice(passed + 1)).toEqual(STEPS.slice(passed));
  });
});
