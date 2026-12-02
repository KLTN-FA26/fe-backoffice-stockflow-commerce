import { describe, expect, it } from "vitest";

import { ORDER_PERMISSIONS } from "@/constants";

import {
  addressChangeFormSchema,
  emptyAddressChangeForm,
  toAddressChangeBody,
} from "./address-change-schemas";
import { toOrderHistoryEntry } from "./history-api";
import { shippingAddressChangeSchema } from "./input-schemas";
import { SHIPPING_ADDRESS_CHANGE_STATUSES, canChangeShippingAddress } from "./shipping-address";

import type { PermissionCode } from "@/lib/auth";
import type { Order, OrderReadStatus } from "./types";

type Facts = Pick<Order, "status" | "statusBeforeHold" | "customerId" | "loadingStarted"> &
  Partial<Pick<Order, "firstLabeledAt">>;

const sales = (code: PermissionCode) => code === ORDER_PERMISSIONS.shippingAddress;
const noPermission = () => false;
const order = (patch: Partial<Facts> = {}): Facts => ({
  status: "Picking",
  statusBeforeHold: null,
  firstLabeledAt: null,
  loadingStarted: false,
  customerId: "c-1",
  ...patch,
});

describe("canChangeShippingAddress — docs 17 §4.7 bước 24, BR-16; 08 BR-04", () => {
  it("Draft và Pending Payment → Picking: Sale (sales-order-addresses:UPDATE) đổi được khi chưa dán nhãn", () => {
    for (const status of SHIPPING_ADDRESS_CHANGE_STATUSES) {
      expect(canChangeShippingAddress(order({ status }), sales)).toBe(true);
    }
    expect(SHIPPING_ADDRESS_CHANGE_STATUSES).toEqual([
      "Draft",
      "Pending Payment",
      "Confirmed",
      "Awaiting Stock",
      "Ready to Fulfill",
      "Picking",
      "Packed",
    ]);
  });

  it("đã có thùng lên xe (loadingStarted) → ẩn nút đổi địa chỉ ở mọi bước", () => {
    for (const status of SHIPPING_ADDRESS_CHANGE_STATUSES) {
      expect(canChangeShippingAddress(order({ status, loadingStarted: true }), sales)).toBe(false);
    }
  });

  it("LC-KHOA2-0212 (anh chốt 02/12): đã dán nhãn vẫn đổi được địa chỉ — nhãn không còn khoá đơn", () => {
    expect(canChangeShippingAddress(order({ firstLabeledAt: "2026-11-18T03:00:00Z" }), sales)).toBe(
      true,
    );
  });

  it("08 §6: đơn tạm giữ (lý do ADDRESS) từ bước cho đổi → đổi được; giữ từ Packed cũng đổi được (chưa lên xe)", () => {
    expect(
      canChangeShippingAddress(
        order({ status: "On Hold", statusBeforeHold: "Ready to Fulfill" }),
        sales,
      ),
    ).toBe(true);
    expect(
      canChangeShippingAddress(order({ status: "On Hold", statusBeforeHold: "Packed" }), sales),
    ).toBe(true);
  });

  it("hợp đồng đã gửi chờ ký, giao một phần trở đi, huỷ, trạng thái lạ: không đổi", () => {
    const closed: OrderReadStatus[] = [
      "Pending Contract",
      "Partially Fulfilled",
      "Shipped",
      "Delivered",
      "Cancelled",
      "Closed",
      "UNKNOWN",
    ];
    for (const status of closed) {
      expect(canChangeShippingAddress(order({ status }), sales)).toBe(false);
    }
  });

  it("thiếu mã quyền (vd quản lý kho, kế toán), hoặc đơn không gắn khách: không có nút", () => {
    expect(canChangeShippingAddress(order(), noPermission)).toBe(false);
    expect(canChangeShippingAddress(order({ customerId: null }), sales)).toBe(false);
  });
});

describe("toOrderHistoryEntry: ADDRESS_CHANGE (BE WF04 G2)", () => {
  const base = { occurredAt: "2026-11-18T02:00:00Z", actorName: "Sale A" };
  const address = (line1: string) => ({
    recipientName: "Kho Bến Thành",
    phone: "0901234567",
    line1,
    line2: null,
    wardName: "Phường Bến Nghé",
    provinceName: "TP. Hồ Chí Minh",
  });

  it("→ mục 'address-change' với địa chỉ cũ và mới thành một dòng", () => {
    expect(
      toOrderHistoryEntry({
        ...base,
        type: "ADDRESS_CHANGE",
        previousAddress: address("1 Lê Lợi"),
        newAddress: address("9 Hai Bà Trưng"),
      }),
    ).toEqual({
      kind: "address-change",
      from: "Kho Bến Thành · 0901234567 — 1 Lê Lợi, Phường Bến Nghé, TP. Hồ Chí Minh",
      to: "Kho Bến Thành · 0901234567 — 9 Hai Bà Trưng, Phường Bến Nghé, TP. Hồ Chí Minh",
      reason: null,
      actorName: "Sale A",
      occurredAt: "2026-11-18T02:00:00Z",
    });
  });

  it("thiếu địa chỉ mới → 'unknown', không đoán", () => {
    expect(toOrderHistoryEntry({ ...base, type: "ADDRESS_CHANGE" }).kind).toBe("unknown");
  });
});

describe("shippingAddressChangeSchema — docs 14 §4.2 bước 9, 17 BR-16", () => {
  it("bắt buộc chọn một địa chỉ giao; id của BE nhận nguyên văn", () => {
    expect(shippingAddressChangeSchema.safeParse({ shippingAddressId: "" }).success).toBe(false);
    expect(shippingAddressChangeSchema.safeParse({ shippingAddressId: "   " }).success).toBe(false);
    expect(
      shippingAddressChangeSchema.parse({
        shippingAddressId: "a0a0a0a0-0000-4000-8000-000000000009",
      }),
    ).toEqual({ shippingAddressId: "a0a0a0a0-0000-4000-8000-000000000009" });
  });
});

describe("Đổi địa chỉ sau khi ký — form và body (HOP-DONG-API-2 §C3 AC3, E-BO6)", () => {
  const signed = {
    ...emptyAddressChangeForm(true),
    shippingAddressId: "addr-1",
    note: "Khách đổi kho nhận",
    surcharge: "250000",
  };
  const issuesOf = (values: object) =>
    addressChangeFormSchema.safeParse(values).error?.issues.map((issue) => issue.path.join(".")) ??
    [];

  it("bằng chứng là tệp: cần uploadId; body chỉ mang evidenceUploadId (đúng một bằng chứng)", () => {
    expect(issuesOf(signed)).toEqual(["evidenceUploadId"]);
    const values = { ...signed, evidenceUploadId: "up-1", evidenceMessageId: "m-stale" };
    expect(toAddressChangeBody(addressChangeFormSchema.parse(values))).toEqual({
      shippingAddressId: "addr-1",
      note: "Khách đổi kho nhận",
      evidenceUploadId: "up-1",
      surcharge: 250000,
    });
  });

  it("bằng chứng là tin nhắn: cần messageId; body chỉ mang evidenceMessageId", () => {
    const message = { ...signed, evidenceKind: "message" as const, evidenceUploadId: "up-stale" };
    expect(issuesOf(message)).toEqual(["evidenceMessageId"]);
    expect(
      toAddressChangeBody(addressChangeFormSchema.parse({ ...message, evidenceMessageId: "m-1" })),
    ).toEqual({
      shippingAddressId: "addr-1",
      note: "Khách đổi kho nhận",
      evidenceMessageId: "m-1",
      surcharge: 250000,
    });
  });

  it("phụ phí bắt buộc, 0 được (không thu thêm), tối đa 999.999.999.999; ghi chú bắt buộc", () => {
    const withFile = { ...signed, evidenceUploadId: "up-1" };
    expect(issuesOf({ ...withFile, surcharge: "" })).toEqual(["surcharge"]);
    expect(issuesOf({ ...withFile, surcharge: "0" })).toEqual([]);
    expect(issuesOf({ ...withFile, surcharge: "999999999999" })).toEqual([]);
    expect(issuesOf({ ...withFile, surcharge: "1000000000000" })).toEqual(["surcharge"]);
    expect(issuesOf({ ...withFile, note: "   " })).toEqual(["note"]);
    expect(
      toAddressChangeBody(addressChangeFormSchema.parse({ ...withFile, surcharge: "0" })).surcharge,
    ).toBe(0);
  });

  it("đơn chưa có hợp đồng ký: chỉ cần địa chỉ; body không mang bằng chứng, phụ phí hay ghi chú", () => {
    const draft = {
      ...emptyAddressChangeForm(false),
      shippingAddressId: "addr-1",
      evidenceUploadId: "up-1",
      surcharge: "5000",
    };
    expect(issuesOf(draft)).toEqual([]);
    expect(toAddressChangeBody(addressChangeFormSchema.parse(draft))).toEqual({
      shippingAddressId: "addr-1",
    });
    expect(issuesOf({ ...draft, shippingAddressId: "" })).toEqual(["shippingAddressId"]);
  });
});
