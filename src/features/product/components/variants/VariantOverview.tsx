"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import {
  PRODUCT_LIFECYCLE_LABELS,
  UI_LABELS,
  VARIANT_PERMISSIONS,
  VARIANT_STATUS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { variantErrorMessage } from "../../variant-errors";
import { CustomerSkuImpact } from "../CustomerSkuImpact";
import { allowedVariantActions } from "../../variant-lifecycle";
import { useProductAxes, useTransitionVariant } from "../../variant-queries";

import type { ReactNode } from "react";
import type { VariantAction } from "../../variant-lifecycle";
import type { Variant } from "../../variant-schemas";

const L = PRODUCT_LIFECYCLE_LABELS.variant;
const DESTRUCTIVE =
  "border-danger text-danger hover:text-danger hover:bg-danger/10 dark:hover:bg-danger/10";

/**
 * Phần đầu panel quy cách: tuỳ chọn, mặc định, lý do ngừng xuất bản, mốc ngừng dùng, nút Sửa và chuyển trạng thái
 * (`allowedVariantActions` — docs 01 §5.1, chốt lại 2026-12-04; UI-only, Backend phải re-check). "Xuất bản" chạy
 * thẳng (khoá kèm lý do khi sản phẩm chưa xuất bản); ngừng xuất bản và ngừng dùng cần xác nhận, ngừng xuất bản
 * không cần lý do.
 */
export function VariantOverview({
  productId,
  variant,
  productPublished,
  acceptsChanges,
  onEdit,
}: {
  productId: string;
  variant: Variant;
  /** Sản phẩm đang PUBLISHED — quy cách mới xuất bản được (BE 409 PRODUCT_NOT_PUBLISHED). */
  productPublished: boolean;
  /** Sản phẩm chưa ngừng kinh doanh: quy cách mới sửa được (BE 409). */
  acceptsChanges: boolean;
  onEdit: () => void;
}) {
  const can = usePermissionChecker();
  const canEditVariant = can(VARIANT_PERMISSIONS.update);
  const transition = useTransitionVariant();
  // An option carries its attribute's code only; the name people know it by is the product's. Until it is read (or if it
  // cannot be) the value stands alone: a code like DUNG_TICH tells a reader nothing.
  const axes = useProductAxes(productId, variant.options.length > 0);
  const [confirming, setConfirming] = useState<VariantAction | null>(null);

  const run = (action: VariantAction) => {
    transition.mutate(
      { productId, variantId: variant.variantId, action: action.code },
      {
        onSettled: () => setConfirming(null),
        onError: (e) =>
          toast.error(
            "Không đổi được trạng thái",
            variantErrorMessage(e, action.code === "publish" ? "publish-variant" : action.code),
          ),
      },
    );
  };
  const actions = allowedVariantActions(variant, can, productPublished, acceptsChanges);
  const obsolete = variant.status === VARIANT_STATUS.OBSOLETE;
  const disabledReasons = actions.flatMap((action) =>
    action.disabledReason ? [action.disabledReason] : [],
  );

  return (
    <section className="space-y-2 text-[0.8125rem]">
      <Row label="Tuỳ chọn">
        {variant.options.length > 0 ? (
          <ul className="space-y-0.5">
            {variant.options.map((option) => {
              const name = axes.data?.find((axis) => axis.attributeId === option.attributeId)?.name;
              return (
                <li key={option.attributeId}>
                  {name && <span className="text-ink-tertiary">{name}: </span>}
                  {option.label}
                </li>
              );
            })}
          </ul>
        ) : (
          "—"
        )}
      </Row>
      <Row label="Quy cách mặc định">{variant.defaultVariant ? "Có" : "Không"}</Row>
      <Row label={UI_LABELS.product.variants.rotatable}>{variant.rotatable ? "Có" : "Không"}</Row>
      {/* Docs 01 §4.9: ngừng theo sản phẩm (tự về khi sản phẩm xuất bản lại) hay ngừng riêng */}
      {variant.status === VARIANT_STATUS.UNPUBLISHED && variant.unpublishedCause && (
        <Row label={L.causeLabel}>{L.cause[variant.unpublishedCause]}</Row>
      )}
      {variant.obsoletedAt && (
        <Row label="Ngừng dùng lúc">{formatDateTime(variant.obsoletedAt)}</Row>
      )}
      {/* Không có nút nào vì trạng thái sản phẩm — nói lý do thay vì để người dùng tự đoán */}
      {!acceptsChanges && (
        <p className="text-ink-tertiary pt-2 text-xs">{UI_LABELS.product.variants.lockedHint}</p>
      )}
      <div className="flex flex-wrap gap-2 pt-2">
        {canEditVariant && !obsolete && acceptsChanges && (
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="size-3.5" /> Sửa
          </Button>
        )}
        {actions.map((action) => (
          <Button
            key={action.code}
            type="button"
            size="sm"
            variant={action.destructive || action.code === "unpublish" ? "outline" : "default"}
            // variant `outline` có `hover:text-foreground` — giữ chữ đỏ khi hover
            className={action.destructive ? DESTRUCTIVE : undefined}
            disabled={transition.isPending || action.disabledReason !== undefined}
            title={action.disabledReason}
            onClick={() => (action.code === "publish" ? run(action) : setConfirming(action))}
          >
            {action.label}
          </Button>
        ))}
      </div>
      {disabledReasons.map((reason) => (
        <p key={reason} className="text-ink-tertiary text-xs">
          {reason}
        </p>
      ))}
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={confirming?.code === "obsolete" ? L.obsoleteTitle : L.unpublishTitle}
        description={
          confirming?.code === "obsolete"
            ? L.obsoleteDescription(variant.sku)
            : L.unpublishDescription(variant.sku)
        }
        confirmLabel={confirming?.label ?? "Xác nhận"}
        variant={confirming?.destructive ? "danger" : "default"}
        loading={transition.isPending}
        onConfirm={() => confirming && run(confirming)}
      >
        {/* Docs 01 §5.1: SKU riêng vẽ trên quy cách này không báo giá / lên đơn được khi quy cách không PUBLISHED */}
        <CustomerSkuImpact
          productId={productId}
          variantId={variant.variantId}
          enabled={confirming !== null && can(VARIANT_PERMISSIONS.read)}
          consequence={
            confirming?.code === "obsolete"
              ? "vẽ trên quy cách này sẽ không báo giá, lên đơn được nữa."
              : "vẽ trên quy cách này sẽ không báo giá, lên đơn được cho tới khi quy cách được xuất bản lại."
          }
        />
      </ConfirmDialog>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="text-ink-tertiary w-[140px] shrink-0 text-xs font-medium">{label}</span>
      <span className="text-ink-primary min-w-0">{children}</span>
    </div>
  );
}
