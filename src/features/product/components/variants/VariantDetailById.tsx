"use client";

import { useVariantById } from "@/features/product";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { ProductLoadError } from "../ProductLoadError";
import { VariantDetail } from "./VariantDetail";

import type { VariantPrintSlot } from "./VariantDetailBody";

/**
 * Chi tiết quy cách mở từ "Quy cách" (`/admin/variants/{id}`): BE `GET /variants/{id}` cho id sản phẩm, rồi dùng
 * lại đúng màn chi tiết (đọc qua `/products/{id}/variants`).
 */
export function VariantDetailById({
  variantId,
  printSlot,
}: {
  variantId: string;
  printSlot?: VariantPrintSlot;
}) {
  const query = useVariantById(variantId);
  if (query.isLoading) return <PageSkeleton variant="detail" />;
  if (!query.data) {
    return <ProductLoadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  return (
    <VariantDetail productId={query.data.productId} variantId={variantId} printSlot={printSlot} />
  );
}
