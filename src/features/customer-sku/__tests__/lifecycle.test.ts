import { describe, expect, it } from "vitest";

import {
  allowedCustomerSkuActions,
  CUSTOMER_SKU_TRANSITIONS,
  customerSkuActions,
  customerSkuSteps,
} from "../lifecycle";
import { customerSkuItemSchema } from "../schemas";
import { unsellableReason } from "../selectors";
import { ROLES, skuItem } from "./fixtures";

const as =
  (role: keyof typeof ROLES) =>
  (code: string): boolean =>
    ROLES[role].some((granted) => granted === code);
const item = (over: Record<string, unknown> = {}) => customerSkuItemSchema.parse(skuItem(over));

describe("CUSTOMER_SKU_TRANSITIONS (docs 01 §5.2)", () => {
  it("Đang dùng ⇄ Tạm chặn, cả hai → Ngừng dùng; Ngừng dùng là cuối", () => {
    expect(CUSTOMER_SKU_TRANSITIONS).toEqual({
      ACTIVE: ["BLOCKED", "OBSOLETE"],
      BLOCKED: ["ACTIVE", "OBSOLETE"],
      OBSOLETE: [],
    });
  });
});

describe("việc theo trạng thái × vai (docs 01 §2)", () => {
  it.each([
    ["salesManager", "ACTIVE", ["block", "obsolete"]],
    ["salesManager", "BLOCKED", ["activate", "obsolete"]],
    ["salesManager", "OBSOLETE", []],
    ["sale", "ACTIVE", []],
    ["sale", "BLOCKED", []],
    ["coordinator", "ACTIVE", []],
    ["coordinator", "BLOCKED", []],
  ] as const)("%s, %s → %j", (role, status, expected) => {
    expect(customerSkuActions(status, as(role))).toEqual(expected);
  });

  it("kích hoạt lại bị khoá khi sản phẩm hoặc quy cách gốc chưa xuất bản; ngừng dùng thì không", () => {
    const locked = [
      { action: "activate", locked: true },
      { action: "obsolete", locked: false },
    ];
    const can = as("salesManager");
    expect(
      allowedCustomerSkuActions(item({ status: "BLOCKED", sourceStatus: "UNPUBLISHED" }), can),
    ).toEqual(locked);
    expect(
      allowedCustomerSkuActions(item({ status: "BLOCKED", productStatus: "UNPUBLISHED" }), can),
    ).toEqual(locked);
  });
});

describe("customerSkuSteps — các bước hiện trên hồ sơ", () => {
  it.each([
    ["ACTIVE", 0, 3],
    ["BLOCKED", 1, 3],
    // Không biết SKU có từng bị tạm chặn không nên không kể bước đó
    ["OBSOLETE", 1, 2],
  ] as const)("%s ở bước %i trong %i", (status, current, count) => {
    const { steps, current: at } = customerSkuSteps(status);
    expect([at, steps.length, steps[at]]).toEqual([current, count, status]);
  });
});

describe("unsellableReason (docs 01 §5.1)", () => {
  it("chỉ nói khi SKU đang dùng mà sản phẩm hoặc quy cách gốc chưa bán", () => {
    expect(unsellableReason(item())).toBeNull();
    expect(unsellableReason(item({ sourceStatus: "OBSOLETE" }))).toMatch(/quy cách/i);
    expect(unsellableReason(item({ productStatus: "UNPUBLISHED" }))).toMatch(/sản phẩm/i);
    expect(unsellableReason(item({ status: "BLOCKED", sourceStatus: "OBSOLETE" }))).toBeNull();
  });
});
