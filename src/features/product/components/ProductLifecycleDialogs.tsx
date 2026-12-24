"use client";

import { useState } from "react";

import { PRODUCT_LIFECYCLE_LABELS, VARIANT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import {
  DISCONTINUE_REASON_MAX,
  productTransitionErrorMessage,
  UNPUBLISH_REASON_MAX,
  unpublishProductSchema,
  useDeleteProduct,
  useDiscontinueProduct,
  useOpenReferences,
  useUnpublishProduct,
} from "@/features/product";

import { CustomerSkuImpact } from "./CustomerSkuImpact";
import { DiscontinueResultDialog } from "./DiscontinueResultDialog";
import { OpenReferencesList } from "./OpenReferencesList";

import type { ApiError } from "@/lib/api";
import type { DiscontinueProductResult, Product } from "@/features/product";

export type LifecycleDialog = "unpublish" | "discontinue" | "delete" | null;

const U = PRODUCT_LIFECYCLE_LABELS.unpublishDialog;

interface Props {
  product: Product;
  dialog: LifecycleDialog;
  onClose: () => void;
  /** Sản phẩm đã bị xoá — màn chi tiết quay về danh sách. */
  onDeleted: () => void;
}

/**
 * Hộp thoại vòng đời cần xác nhận / lý do — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): ngừng xuất bản (lý
 * do bắt buộc ≤ 500, `unpublishProductSchema`), ngừng kinh doanh (lý do, gửi `version`), xoá bản nháp (BR-02).
 * Lỗi hiện TRONG hộp thoại (modal che phần còn lại); 409 version / trạng thái cũ thì mutation tự tải lại chi tiết.
 */
export function ProductLifecycleDialogs({ product, dialog, onClose, onDeleted }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscontinueProductResult | null>(null);
  const unpublish = useUnpublishProduct();
  const discontinue = useDiscontinueProduct();
  const canReadVariants = usePermissionChecker()(VARIANT_PERMISSIONS.read);
  const remove = useDeleteProduct();
  const pending = unpublish.isPending || discontinue.isPending || remove.isPending;
  // Chỉ tải chứng từ còn mở khi hộp thoại ngừng kinh doanh mở.
  const references = useOpenReferences(product.productId, dialog === "discontinue");

  const fail = (e: ApiError) => setError(productTransitionErrorMessage(e));
  const settle = { onSuccess: onClose, onError: fail };
  const change = (open: boolean) => {
    if (open || pending) return;
    setError(null);
    onClose();
  };
  const name = product.name;

  return (
    <>
      <ConfirmDialog
        open={dialog === "unpublish"}
        onOpenChange={change}
        title={U.title}
        description={U.description(name)}
        confirmLabel={U.confirm}
        requireReason
        reasonLabel={U.reasonLabel}
        reasonMaxLength={UNPUBLISH_REASON_MAX}
        closeOnConfirm={false}
        loading={unpublish.isPending}
        error={dialog === "unpublish" ? error : null}
        onConfirm={(reason) => {
          // Docs 01 §4.9 bước 1: lý do bắt buộc, ≤ 500 ký tự — cùng luật BE `Product.requireReason`
          const parsed = unpublishProductSchema.safeParse({ reason: reason ?? "" });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? null);
            return;
          }
          setError(null);
          unpublish.mutate({ id: product.productId, reason: parsed.data.reason }, settle);
        }}
      />
      <ConfirmDialog
        open={dialog === "discontinue"}
        onOpenChange={change}
        title="Ngừng kinh doanh sản phẩm?"
        description={`${name} sẽ ngừng kinh doanh vĩnh viễn, không hoàn tác được. Đơn mua và đơn bán đang mở vẫn được xử lý tiếp.`}
        confirmLabel="Ngừng kinh doanh"
        requireReason
        reasonLabel="Lý do ngừng kinh doanh"
        reasonMaxLength={DISCONTINUE_REASON_MAX}
        closeOnConfirm={false}
        loading={discontinue.isPending}
        error={dialog === "discontinue" ? error : null}
        onConfirm={(reason) => {
          if (!reason?.trim()) return;
          setError(null);
          discontinue.mutate(
            { id: product.productId, reason: reason.trim(), version: product.version },
            {
              onSuccess: (done) => {
                onClose();
                // Không phải lỗi: sản phẩm đã ngừng, nhưng còn chứng từ mở → hiện chi tiết để xử lý tiếp.
                if (done.warnings.length > 0 || done.openReferences.length > 0) setResult(done);
              },
              onError: fail,
            },
          );
        }}
      >
        <div className="space-y-2">
          <DiscontinueReferences query={references} />
          <CustomerSkuImpact
            productId={product.productId}
            enabled={dialog === "discontinue" && product.type === "Customizable" && canReadVariants}
            consequence="trên sản phẩm này sẽ ngừng dùng theo sản phẩm."
          />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={change}
        title="Xoá sản phẩm nháp?"
        description={`${name} cùng quy cách và ảnh của nó sẽ bị xoá vĩnh viễn, không hoàn tác được.`}
        confirmLabel="Xoá sản phẩm"
        closeOnConfirm={false}
        loading={remove.isPending}
        error={dialog === "delete" ? error : null}
        onConfirm={() => {
          setError(null);
          remove.mutate(
            { id: product.productId, version: product.version },
            { onSuccess: onDeleted, onError: fail },
          );
        }}
      />
      <DiscontinueResultDialog result={result} onClose={() => setResult(null)} />
    </>
  );
}

function DiscontinueReferences({ query }: { query: ReturnType<typeof useOpenReferences> }) {
  // Cùng khoá với thẻ cột phải: lúc mở, hộp thoại có thể đang giữ bản thẻ đã tải trong khi lấy bản
  // mới — chờ bản mới thay vì đưa danh sách cũ ra trước nút xác nhận.
  if (query.isLoading || query.isFetching) {
    return <p className="text-ink-tertiary text-xs">Đang kiểm tra chứng từ còn mở…</p>;
  }
  if (query.isError || !query.data) {
    return (
      <p className="text-ink-tertiary text-xs">
        Không tải được danh sách chứng từ còn mở. Vẫn ngừng kinh doanh được; kết quả sẽ báo lại các
        chứng từ còn mở.
      </p>
    );
  }
  if (query.data.references.length === 0) {
    return (
      <p className="text-ink-tertiary text-xs">
        Hiện không có Đơn sản xuất hoặc đơn bán đang mở tham chiếu SKU của sản phẩm.
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      <p className="text-warning-ink text-xs font-medium">
        Còn chứng từ đang mở tham chiếu SKU của sản phẩm (vẫn được xử lý tiếp sau khi ngừng):
      </p>
      <OpenReferencesList references={query.data.references} truncated={query.data.truncated} />
    </div>
  );
}
