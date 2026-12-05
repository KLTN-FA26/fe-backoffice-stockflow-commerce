"use client";

import { PRODUCT_STATUS, UI_LABELS } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { LifecycleSteps } from "@/components/shared/ObjectPage";

import type { Product, ProductStatus } from "@/features/product";

const S = PRODUCT_STATUS;

/**
 * Các bước vòng đời sản phẩm hiện trên khung hồ sơ — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới):
 * Nháp → Đã xuất bản ⇄ Ngừng xuất bản → Ngừng kinh doanh. Sản phẩm đã ngừng kinh doanh chỉ hiện các bước nó thật sự
 * đi qua (mốc `publishedAt` / `unpublishedAt`), để không tô "đã qua" cho bước chưa từng tới.
 */
export function productLifecycleSteps(
  product: Pick<Product, "status" | "publishedAt" | "unpublishedAt">,
): { steps: readonly ProductStatus[]; current: number } {
  if (product.status === S.DISCONTINUED) {
    const steps: ProductStatus[] = [S.DRAFT];
    if (product.publishedAt) steps.push(S.PUBLISHED);
    if (product.unpublishedAt) steps.push(S.UNPUBLISHED);
    steps.push(S.DISCONTINUED);
    return { steps, current: steps.length - 1 };
  }
  const steps: readonly ProductStatus[] = [S.DRAFT, S.PUBLISHED, S.UNPUBLISHED, S.DISCONTINUED];
  return { steps, current: Math.max(steps.indexOf(product.status), 0) };
}

export function ProductLifecycleStepper({
  product,
}: {
  product: Pick<Product, "status" | "publishedAt" | "unpublishedAt">;
}) {
  const { steps, current } = productLifecycleSteps(product);
  return (
    <LifecycleSteps
      label={UI_LABELS.product.lifecycle.title}
      steps={steps.map((step) => statusLabelVi(step, "product") ?? step)}
      current={current}
      endTone={product.status === S.DISCONTINUED ? "muted" : undefined}
    />
  );
}
