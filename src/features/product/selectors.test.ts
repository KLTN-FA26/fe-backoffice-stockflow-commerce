import { describe, expect, it } from "vitest";

import { shouldFlagProductRow, taxClassLabel } from "./selectors";

import type { Product } from "./types";

describe("Product Master presentation", () => {
  it("flags products needing attention: unpublished or discontinued (docs 01 §5.1, chốt lại 2026-12-04)", () => {
    const product = (status: Product["status"]) => ({ status }) as Product;
    // Ngừng xuất bản đang treo — cần xuất bản lại hoặc ngừng hẳn
    expect(shouldFlagProductRow(product("Unpublished"))).toBe(true);
    expect(shouldFlagProductRow(product("Discontinued"))).toBe(true);
    expect(shouldFlagProductRow(product("Draft"))).toBe(false);
    expect(shouldFlagProductRow(product("Published"))).toBe(false);
  });

  it("labels the tax class in Vietnamese (BE TaxClass), unknown values shown as-is", () => {
    expect(taxClassLabel("standard")).toBe("Tiêu chuẩn");
    expect(taxClassLabel("REDUCED")).toBe("Giảm thuế");
    expect(taxClassLabel("exempt")).toBe("Miễn thuế");
    expect(taxClassLabel("LUXURY")).toBe("LUXURY");
  });
});
