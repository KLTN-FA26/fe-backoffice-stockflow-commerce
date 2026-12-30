"use client";

import { useId, useState } from "react";
import { Ban, EyeOff, Globe } from "lucide-react";

import { PRODUCT_LIFECYCLE_LABELS, UI_LABELS, VARIANT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";
import { toast } from "@/components/shared/Toast";

import { variantErrorMessage } from "../../variant-errors";
import { allowedVariantActions } from "../../variant-lifecycle";
import { useTransitionVariant } from "../../variant-queries";
import { CustomerSkuImpact } from "../CustomerSkuImpact";

import type { LucideIcon } from "lucide-react";
import type { VariantAction } from "../../variant-lifecycle";
import type { Variant } from "../../variant-schemas";

const L = PRODUCT_LIFECYCLE_LABELS.variant;
const TEXT = UI_LABELS.product.variants.detail;
const ICON: Record<VariantAction["code"], LucideIcon> = {
  publish: Globe,
  unpublish: EyeOff,
  obsolete: Ban,
};

/**
 * Đầu trang quy cách, cùng dáng đầu trang sản phẩm: tên, trạng thái, SKU; bên phải là việc chính (xuất bản / ngừng xuất
 * bản), việc phá huỷ (ngừng dùng) trong menu "⋯". Nút theo `allowedVariantActions` (docs 01 §5.1, chốt lại 2026-12-04;
 * UI-only, Backend phải re-check). "Xuất bản" chạy thẳng, khoá kèm lý do khi sản phẩm chưa xuất bản; ngừng xuất bản và
 * ngừng dùng cần xác nhận.
 */
export function VariantObjectHeader({
  productId,
  variant,
  productPublished,
  acceptsChanges,
}: {
  productId: string;
  variant: Variant;
  /** Sản phẩm đang PUBLISHED: quy cách mới xuất bản được (BE 409 PRODUCT_NOT_PUBLISHED). */
  productPublished: boolean;
  /** Sản phẩm chưa ngừng kinh doanh: quy cách mới đổi được (BE 409). */
  acceptsChanges: boolean;
}) {
  const can = usePermissionChecker();
  const transition = useTransitionVariant();
  const reasonId = useId();
  const [confirming, setConfirming] = useState<VariantAction | null>(null);
  const actions = allowedVariantActions(variant, can, productPublished, acceptsChanges);
  const primary = actions.find((action) => !action.destructive);
  const menu = actions.filter((action) => action !== primary);
  const reason = actions.find((action) => action.disabledReason)?.disabledReason;

  const run = (action: VariantAction) =>
    transition.mutate(
      { productId, variantId: variant.variantId, action: action.code },
      {
        onSettled: () => setConfirming(null),
        onError: (e) =>
          toast.error(
            TEXT.transitionFailed,
            variantErrorMessage(e, action.code === "publish" ? "publish-variant" : action.code),
          ),
      },
    );
  const trigger = (action: VariantAction) => (
    <ActionTrigger
      key={action.code}
      icon={ICON[action.code]}
      label={action.label}
      danger={action.destructive}
      disabled={transition.isPending || action.disabledReason !== undefined}
      describedBy={action.disabledReason && reasonId}
      onClick={() => (action.code === "publish" ? run(action) : setConfirming(action))}
    />
  );
  const obsoleting = confirming?.code === "obsolete";

  return (
    <>
      <ObjectHeader
        name={variant.name}
        status={<StatusDot domain="sku" status={variant.status} size="sm" withIcon />}
        // Không qua `code` của ObjectHeader: nó rút gọn chuỗi > 13 ký tự (dành cho UUID), SKU phải đọc đủ
        meta={<span className={`${FACT_CODE_CLASS} text-ink-primary`}>{variant.sku}</span>}
        actions={
          actions.length > 0 && (
            <>
              <ObjectActions
                primary={primary && trigger(primary)}
                menuLabel={TEXT.moreActions}
                hasMenu={menu.length > 0}
              >
                {menu.map(trigger)}
              </ObjectActions>
              {reason && (
                <p id={reasonId} className="text-ink-tertiary max-w-80 text-xs lg:text-right">
                  {reason}
                </p>
              )}
            </>
          )
        }
      />
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={obsoleting ? L.obsoleteTitle : L.unpublishTitle}
        description={
          obsoleting ? L.obsoleteDescription(variant.sku) : L.unpublishDescription(variant.sku)
        }
        confirmLabel={confirming?.label ?? ""}
        variant={obsoleting ? "danger" : "default"}
        loading={transition.isPending}
        onConfirm={() => confirming && run(confirming)}
      >
        {/* Docs 01 §5.1: SKU riêng vẽ trên quy cách này không báo giá / lên đơn được khi quy cách không PUBLISHED */}
        <CustomerSkuImpact
          productId={productId}
          variantId={variant.variantId}
          enabled={confirming !== null && can(VARIANT_PERMISSIONS.read)}
          consequence={obsoleting ? L.obsoleteSkuImpact : L.unpublishSkuImpact}
        />
      </ConfirmDialog>
    </>
  );
}
