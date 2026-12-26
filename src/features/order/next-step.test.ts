/**
 * L2 + L3 (soát luồng 03/12): dải "Việc tiếp theo" theo vai trò và giai đoạn — Sale chọn kho xuất, Điều phối lập đơn sản
 * xuất, Kho xuất kho chỉ khi BE nói xuất được (`releaseReadiness`), người khác thấy đang chờ ai.
 */
import { describe, expect, it } from "vitest";

import {
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";

import { orderNextStep } from "./next-step";

import type { PermissionCode } from "@/lib/auth";
import type { ReleaseReadiness } from "./release-readiness-schemas";
import type { Order } from "./types";

const ORDER_ID = "0b6f7c1e-4c5d-4f1a-9a77-2f3e6f1d2a10";

// HOP-DONG-API 18/12 §8.2: chọn kho xuất tay (đơn không có yêu cầu xin giá) là việc của Điều phối
const ROLES = {
  sales: [ORDER_PERMISSIONS.read],
  coordinator: [PRODUCTION_ORDER_PERMISSIONS.create, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update],
  warehouse: [ORDER_PERMISSIONS.release],
} satisfies Record<string, PermissionCode[]>;
type Role = keyof typeof ROLES;

const readiness = (patch: Partial<ReleaseReadiness>): ReleaseReadiness => ({
  releasable: false,
  reason: null,
  kind: "BATCH",
  deliveryBatchId: "batch-1",
  batchSeq: 1,
  neededCartons: 20,
  heldCartons: 0,
  ...patch,
});
const NO_WAREHOUSE = readiness({ reason: "NO_SHIPPING_WAREHOUSE" });
const SHORT = readiness({ reason: "ORDER_STOCK_NOT_HELD", heldCartons: 0 });
const FULL = readiness({ releasable: true, heldCartons: 20 });

function stepFor(role: Role, status: Order["status"], ready: ReleaseReadiness | null) {
  const codes: readonly PermissionCode[] = ROLES[role];
  // "Xuất kho" có trong thao tác được phép: Quản lý kho + trạng thái BE nhận lệnh xuất kho (lifecycle-actions)
  const canRelease =
    role === "warehouse" && ["Confirmed", "Awaiting Stock", "Partially Fulfilled"].includes(status);
  return orderNextStep(
    { orderId: ORDER_ID, status, releaseReadiness: ready },
    (code) => codes.includes(code),
    canRelease,
  );
}

describe("orderNextStep — trước khi xác nhận: việc của hợp đồng (mọi vai trò thấy, neo khối Hợp đồng)", () => {
  it.each([
    ["Draft", "sales", "Lập hợp đồng", "#contract"],
    ["Pending Contract", "sales", "Ghi nhận hợp đồng khách đã ký", "#contract"],
    // Người còn nợ bước này là khách (BE `OrderNextSteps`), không phải Kế toán; việc nằm ở các đợt thanh toán
    ["Pending Payment", "customer", "Trả đợt khi ký, Kế toán ghi nhận khi tiền về", "#payment"],
  ] as const)("%s → %s: %s", (status, actor, text, href) => {
    const step = stepFor("warehouse", status, null);
    expect(step).toMatchObject({ actor, text, action: { kind: "anchor", href } });
  });
});

describe("orderNextStep — đơn nháp theo hợp đồng của nó (soát luồng VPS 03/12, lỗi 4)", () => {
  const draft = (contract: Parameters<typeof orderNextStep>[3]) =>
    orderNextStep(
      { orderId: ORDER_ID, status: "Draft", releaseReadiness: null },
      () => true,
      false,
      contract,
    );

  it("chưa có hợp đồng: Sale lập hợp đồng", () => {
    expect(draft(null)).toMatchObject({ actor: "sales", text: "Lập hợp đồng" });
  });
  it("đã có hợp đồng nháp: Sale hoàn thiện và gửi, không còn 'Lập hợp đồng'", () => {
    expect(draft({ status: "DRAFT", creditReview: "NONE" })).toMatchObject({
      actor: "sales",
      text: "Hoàn thiện và gửi hợp đồng cho khách",
      action: { kind: "anchor", href: "#contract" },
    });
  });
  it("hợp đồng nháp đang chờ duyệt tín dụng: việc của Kế toán", () => {
    expect(draft({ status: "DRAFT", creditReview: "PENDING" })).toMatchObject({
      actor: "accountant",
      text: "Duyệt tín dụng hợp đồng trước khi gửi khách",
    });
  });
  it("hợp đồng đã huỷ: lập lại", () => {
    expect(draft({ status: "CANCELLED", creditReview: "NONE" })).toMatchObject({
      text: "Lập hợp đồng",
    });
  });
});

describe("orderNextStep — đã xác nhận, theo vai trò người xem", () => {
  it.each([
    // [vai trò, readiness, actor, câu, loại nút]
    ["sales", NO_WAREHOUSE, "coordinator", "Chờ Điều phối chọn kho xuất.", null],
    [
      "coordinator",
      NO_WAREHOUSE,
      "coordinator",
      "Chọn kho xuất để giữ hàng cho đơn.",
      "choose-warehouse",
    ],
    [
      "warehouse",
      NO_WAREHOUSE,
      "coordinator",
      "Chưa tới bước của kho: Chưa chọn kho xuất.",
      "release",
    ],
    [
      "coordinator",
      SHORT,
      "coordinator",
      "Lập đơn sản xuất cho đợt 1, đã giữ 0/20 thùng.",
      "draw-up",
    ],
    [
      "sales",
      SHORT,
      "coordinator",
      "Chờ Điều phối lập đơn sản xuất. Đợt 1 mới giữ 0/20 thùng.",
      null,
    ],
    [
      "warehouse",
      SHORT,
      "coordinator",
      "Chưa tới bước của kho: Đợt 1 mới giữ 0/20 thùng.",
      "release",
    ],
    ["warehouse", FULL, "warehouse", "Đợt 1 đủ hàng (20 thùng), xuất kho được.", "release"],
    ["sales", FULL, "warehouse", "Đợt 1 đủ hàng, chờ Kho xuất kho.", null],
  ] as const)("%s · %o → %s", (role, ready, actor, text, action) => {
    const step = stepFor(role, "Confirmed", ready);
    expect(step?.actor).toBe(actor);
    expect(step?.text).toBe(text);
    expect(step?.action?.kind ?? null).toBe(action);
  });

  it("lập đơn sản xuất mở thẳng hộp Lập của đúng đơn và đợt", () => {
    const step = stepFor(
      "coordinator",
      "Confirmed",
      readiness({ reason: "ORDER_STOCK_NOT_HELD", batchSeq: 2 }),
    );
    expect(step?.action).toEqual({
      kind: "draw-up",
      href: `/admin/production-orders?tab=batches&drawOrder=${ORDER_ID}&drawBatch=2`,
    });
  });

  it("đơn sản xuất đã gửi (Đang chờ hàng): Sale / Điều phối thấy chờ hàng về, không có nút lập", () => {
    expect(stepFor("coordinator", "Awaiting Stock", SHORT)).toMatchObject({
      text: "Chờ hàng sản xuất về. Đợt 1 mới giữ 0/20 thùng.",
      action: null,
    });
  });

  it("đơn không có lịch giao (kind ORDER): nói 'Đơn', nút 'Xuất kho'", () => {
    const step = stepFor(
      "warehouse",
      "Confirmed",
      readiness({ releasable: true, kind: "ORDER", batchSeq: null, heldCartons: 20 }),
    );
    expect(step).toMatchObject({
      text: "Đơn đủ hàng (20 thùng), xuất kho được.",
      action: { seq: null },
    });
  });
});

describe("L2 — nút Xuất kho chỉ bật khi BE nói xuất được", () => {
  it("đã giữ 0/20 thùng → nút khoá kèm lý do", () => {
    expect(stepFor("warehouse", "Confirmed", SHORT)?.action).toEqual({
      kind: "release",
      seq: 1,
      enabled: false,
      reason: "Đợt 1 mới giữ 0/20 thùng.",
    });
  });

  it("đã giữ 20/20 thùng → nút bật, không lý do", () => {
    expect(stepFor("warehouse", "Confirmed", FULL)?.action).toEqual({
      kind: "release",
      seq: 1,
      enabled: true,
      reason: null,
    });
  });

  it("lý do khác (đợt trước chưa bàn giao): chỉ Quản lý kho thấy, kèm nút khoá", () => {
    const blocked = readiness({ reason: "DELIVERY_BATCH_NOT_NEXT", batchSeq: 2 });
    expect(stepFor("warehouse", "Partially Fulfilled", blocked)).toMatchObject({
      text: "Chưa tới bước của kho: Đợt trước còn hàng chưa bàn giao.",
      action: { kind: "release", enabled: false },
    });
    expect(stepFor("sales", "Partially Fulfilled", blocked)).toBeNull();
  });

  it("mã lý do lạ → câu chung, không đoán", () => {
    expect(
      stepFor("warehouse", "Confirmed", readiness({ reason: "SOMETHING_NEW" }))?.action,
    ).toMatchObject({
      reason: "Lúc này chưa xuất kho được.",
    });
  });

  it("BE cũ chưa trả releaseReadiness → không có dải (nút giữ cách gate cũ ở đầu trang)", () => {
    expect(stepFor("warehouse", "Confirmed", null)).toBeNull();
  });

  it("đã xuất kho / kết thúc → không có dải", () => {
    for (const status of ["Ready to Fulfill", "Shipped", "Cancelled", "Closed"] as const)
      expect(stepFor("warehouse", status, FULL), status).toBeNull();
  });
});
