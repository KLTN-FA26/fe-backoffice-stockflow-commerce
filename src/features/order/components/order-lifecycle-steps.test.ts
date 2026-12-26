/**
 * L8 (LUONG-VA-LOI §3): thanh tiến trình theo việc thật — mỗi trạng thái BE tô đúng bước; nhánh rẽ giữ các bước đã qua
 * (theo `statusBeforeHold`, không thì theo mốc thời gian) và chen trạng thái hiện tại vào đúng chỗ.
 */
import { describe, expect, it } from "vitest";

import { ORDER_LIFECYCLE_STEP_LABELS } from "@/constants";

import { orderLifecycle, redeliveryStage } from "./order-lifecycle-steps";

import type { DeliveryFailureCase } from "../delivery-failure-schemas";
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
    // Lấy hàng và kiểm thùng là hai bước riêng (chốt 03/12/2026)
    ["Picking", "Lấy hàng"],
    ["Packed", "Kiểm thùng"],
    // Giao một phần: vào ngay khi trạm kiểm thùng xong một phần, có thể chưa bàn giao gì
    ["Partially Fulfilled", "Kiểm thùng"],
    ["Shipped", "Đang vận chuyển"],
    ["Delivered", "Đã giao"],
    ["Completed", "Hoàn tất"],
  ] as const)("%s → bước '%s'", (status, step) => {
    const flow = at({ status });
    expect(flow.steps).toEqual(STEPS);
    expect(flow.steps[flow.current]).toBe(step);
  });

  it("Đã đóng: mọi bước đã qua", () => {
    expect(at({ status: "Closed" })).toEqual({ steps: STEPS, current: STEPS.length, alerts: {} });
  });

  it("trạng thái lạ: không đoán bước", () => {
    expect(at({ status: "UNKNOWN" }).current).toBe(-1);
  });
});

describe("orderLifecycle — nhánh rẽ giữ các bước đã qua", () => {
  it.each([
    // [tên ca, đầu vào, nhãn nhánh, số bước đã qua trước nhánh]
    ["tạm giữ lúc đã đóng gói", { status: "On Hold", statusBeforeHold: "Packed" }, "Tạm giữ", 6],
    ["tạm giữ lúc đã xác nhận", { status: "On Hold", statusBeforeHold: "Confirmed" }, "Tạm giữ", 2],
    ["giữ công nợ lúc ký", { status: "On Hold", holdReason: "CREDIT" }, "Tạm giữ", 1],
    [
      "giữ vì giao thất bại (từ giao một phần)",
      { status: "On Hold", statusBeforeHold: "Partially Fulfilled" },
      "Tạm giữ",
      6,
    ],
    [
      "giao thất bại",
      { status: "Delivery Failed", shippedAt: "2026-12-01T00:00:00Z" },
      "Giao thất bại",
      8,
    ],
    [
      "trả hàng sau khi giao",
      { status: "Returned", deliveredAt: "2026-12-02T00:00:00Z" },
      "Đã nhận hàng trả",
      9,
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

describe("orderLifecycle — đơn đã huỷ dừng ở đó, không vẽ bước nào phía sau", () => {
  it.each([
    ["sau khi xuất kho", { releasedAt: "2026-12-01T00:00:00Z" }, 5],
    ["trước khi xuất kho", {}, 0],
  ] as const)("%s", (_name, patch, passed) => {
    const flow = at({ status: "Cancelled", ...patch });
    expect(flow.steps).toEqual([...STEPS.slice(0, passed), "Đã huỷ"]);
    expect(flow.current).toBe(flow.steps.length);
    expect(flow.endTone).toBe("muted");
  });
});

describe("orderLifecycle — giao lại hàng hoàn (WF-05, chốt 03/12/2026)", () => {
  const partial = { status: "Partially Fulfilled" } as const;

  it("hàng còn ở khu xuất: đứng ở Kiểm thùng, ghi chú đỏ 'Giao hàng lại' dưới bước đó", () => {
    const flow = at(partial);
    const redelivery = orderLifecycle({ ...base, ...partial }, "check");
    expect(redelivery.steps).toEqual(STEPS);
    expect(redelivery.steps[redelivery.current]).toBe("Kiểm thùng");
    expect(redelivery.alerts).toEqual({ [redelivery.current]: "Giao hàng lại" });
    expect(flow.alerts).toEqual({});
  });

  it("thùng đã cất lên kệ: đứng ở Lấy hàng, vẫn ghi 'Giao hàng lại'", () => {
    const flow = orderLifecycle({ ...base, ...partial }, "picking");
    expect(flow.steps[flow.current]).toBe("Lấy hàng");
    expect(flow.alerts[flow.current]).toBe("Giao hàng lại");
  });

  it("đơn không ở giao một phần (vd đang tạm giữ): bỏ qua chuyến giao lại, thanh theo trạng thái", () => {
    const flow = orderLifecycle(
      { ...base, status: "On Hold", statusBeforeHold: "Partially Fulfilled" },
      "check",
    );
    expect(flow.steps[flow.current]).toBe("Tạm giữ");
    expect(flow.alerts).toEqual({});
  });
});

describe("redeliveryStage — bước của chuyến giao lại theo các ca", () => {
  type Case = Pick<DeliveryFailureCase, "status" | "straightToCheck" | "releasedAt">;
  const ca = (patch: Pick<Case, "status"> & Partial<Case>): Case => ({
    straightToCheck: false,
    releasedAt: null,
    ...patch,
  });

  it.each([
    ["không có ca giao lại", [ca({ status: "OPEN" })], null],
    [
      "phát hành thẳng sang kiểm thùng",
      [ca({ status: "REDELIVERY", straightToCheck: true, releasedAt: "x" })],
      "check",
    ],
    ["Sale vừa duyệt, chưa phát hành", [ca({ status: "REDELIVERY" })], "check"],
    [
      "phát hành phải lấy hàng (thùng trên kệ)",
      [ca({ status: "REDELIVERY", releasedAt: "x" })],
      "picking",
    ],
    [
      "đã bàn giao lại",
      [ca({ status: "REDELIVERED", straightToCheck: true, releasedAt: "x" })],
      null,
    ],
  ] as const)("%s", (_name, cases, stage) => {
    expect(redeliveryStage(cases)).toBe(stage);
  });
});
