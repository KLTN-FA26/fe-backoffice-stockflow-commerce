"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api";
import { productKeys, productTransitionErrorMessage, usePublishProduct } from "@/features/product";

import type { Product, ProductAction, ProductTransition } from "@/features/product";
import type { LifecycleDialog } from "./ProductLifecycleDialogs";

/**
 * Hành động trạng thái trên trang chi tiết — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): "Xuất bản" chạy
 * thẳng; ngừng xuất bản (lý do ≤ 500), ngừng kinh doanh (lý do), xoá nháp mở `ProductLifecycleDialogs`.
 * Xuất bản lỗi (thiếu danh mục / thương hiệu / nhóm thuế…) hiện nội dòng dưới header, không toast; xuất bản lại
 * mà còn quy cách chưa về (`variantsLeftUnpublished`) thì báo, không chặn.
 * 409 trạng thái / version cũ: mutation tự tải lại chi tiết (`withStaleRefetch`).
 */
export function useProductStatusActions(product: Product | null) {
  const publishMutation = usePublishProduct();
  const [dialog, setDialog] = useState<LifecycleDialog>(null);
  // Mutation xong ngay khi BE trả lời, nhưng trạng thái trên trang chỉ đổi khi chi tiết tải lại (vài giây):
  // giữ nút ở "Đang xử lý…" tới lúc đó để người dùng không tưởng chưa ăn mà bấm lại.
  const [running, setRunning] = useState<ProductTransition | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [leftUnpublished, setLeftUnpublished] = useState<readonly string[]>([]);
  const queryClient = useQueryClient();

  const run = async (action: ProductAction) => {
    if (!product) return;
    if (action.transition !== "publish") {
      setDialog(action.transition);
      return;
    }
    const productId = product.productId;
    setPublishError(null);
    setLeftUnpublished([]);
    setRunning("publish");
    try {
      const result = await publishMutation.mutateAsync(productId);
      setLeftUnpublished(result.variantsLeftUnpublished);
      await queryClient.refetchQueries({ queryKey: productKeys.detail(productId) });
    } catch (error: unknown) {
      setPublishError(
        error instanceof ApiError
          ? productTransitionErrorMessage(error)
          : "Đã xảy ra lỗi không xác định.",
      );
    } finally {
      setRunning(null);
    }
  };

  return {
    isPending: running !== null || publishMutation.isPending,
    pendingAction: running,
    run,
    dialog,
    closeDialog: () => setDialog(null),
    publishError,
    dismissPublishError: () => setPublishError(null),
    /** id quy cách BE trả trong `variantsLeftUnpublished` — trang đổi sang SKU từ danh sách quy cách. */
    leftUnpublished,
    dismissLeftUnpublished: () => setLeftUnpublished([]),
  };
}
