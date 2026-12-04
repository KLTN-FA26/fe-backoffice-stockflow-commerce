import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PRODUCT_STATUS } from "@/constants";

import { ProductLifecycleStepper, productLifecycleSteps } from "./ProductLifecycleSteps";

import type { Product } from "@/features/product";

type Facts = Pick<Product, "status" | "publishedAt" | "unpublishedAt">;

function steps(product: Facts) {
  render(<ProductLifecycleStepper product={product} />);
  return within(screen.getByRole("list")).getAllByRole("listitem");
}
const current = (items: HTMLElement[]) =>
  items.find((item) => item.getAttribute("aria-current") === "step");

describe("ProductLifecycleStepper — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới)", () => {
  it("bốn bước, nhãn tiếng Việt, không còn Chờ duyệt / Đã duyệt / Tạm ngưng", () => {
    const items = steps({ status: PRODUCT_STATUS.DRAFT });
    expect(items.map((item) => item.textContent)).toEqual([
      "Nháp",
      "Đã xuất bản",
      "Ngừng xuất bản",
      "Ngừng kinh doanh",
    ]);
    expect(document.body).not.toHaveTextContent(/Chờ duyệt|Đã duyệt|Tạm ngưng/);
    expect(current(items)).toHaveTextContent("Nháp");
  });

  it("Ngừng xuất bản là bước hiện tại", () => {
    expect(current(steps({ status: PRODUCT_STATUS.UNPUBLISHED }))).toHaveTextContent(
      "Ngừng xuất bản",
    );
  });

  it("Ngừng kinh doanh từ Nháp: chỉ hiện bước đã thật sự đi qua", () => {
    expect(productLifecycleSteps({ status: PRODUCT_STATUS.DISCONTINUED }).steps).toEqual([
      PRODUCT_STATUS.DRAFT,
      PRODUCT_STATUS.DISCONTINUED,
    ]);
  });

  it("Ngừng kinh doanh sau khi xuất bản rồi ngừng xuất bản: đủ bốn bước, bước cuối hiện tại", () => {
    const result = productLifecycleSteps({
      status: PRODUCT_STATUS.DISCONTINUED,
      publishedAt: "2026-11-01T00:00:00Z",
      unpublishedAt: "2026-11-20T00:00:00Z",
    });
    expect(result.steps).toHaveLength(4);
    expect(result.current).toBe(3);
  });
});
