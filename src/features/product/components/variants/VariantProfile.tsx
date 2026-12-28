"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRODUCT_LIFECYCLE_LABELS,
  PRODUCT_PERMISSIONS,
  UI_LABELS,
  VARIANT_PERMISSIONS,
  VARIANT_STATUS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { statusLabelVi } from "@/lib/status-map";
import { Notice } from "@/components/shared/Notice";
import {
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";
import { Button } from "@/components/ui/button";

import { useSkuUnits } from "../../carton-queries";
import { cartonOf } from "../../carton-schemas";
import { variantLifecycleSteps } from "../../variant-lifecycle";
import { useProductAxes } from "../../variant-queries";
import { isCustomerOwnedSku } from "../../variant-schemas";

import type { ReactNode } from "react";
import type { Variant } from "../../variant-schemas";

const L = PRODUCT_LIFECYCLE_LABELS.variant;
const V = UI_LABELS.product.variants;
const TEXT = V.detail;

/**
 * Khung hồ sơ của quy cách, cùng dáng khung hồ sơ sản phẩm: vòng đời và nút "Chỉnh sửa" ở đầu khung, dưới là lưới thông
 * số. Quy cách chưa có đúng một thùng thì nhắc ngay dưới khung, vì phần thùng nằm trong tab (docs 01 BR-03).
 */
export function VariantProfile({
  productId,
  productName,
  variant,
  acceptsChanges,
  customizable,
  onEdit,
}: {
  productId: string;
  productName: string;
  variant: Variant;
  /** Sản phẩm chưa ngừng kinh doanh: quy cách mới sửa được (BE 409). */
  acceptsChanges: boolean;
  /** Sản phẩm nhận in theo mẫu: thiếu thùng thì khách không gửi duyệt thiết kế được. */
  customizable: boolean;
  onEdit: () => void;
}) {
  const can = usePermissionChecker();
  const ownedSku = isCustomerOwnedSku(variant);
  const obsolete = variant.status === VARIANT_STATUS.OBSOLETE;
  // An option carries its attribute's code only; the name people know it by is the product's. Until it is read (or if it
  // cannot be) the value stands under a plain "Tuỳ chọn": a code like DUNG_TICH tells a reader nothing.
  const axes = useProductAxes(productId, variant.options.length > 0);
  // SKU riêng đóng theo thùng của quy cách gốc, không có thùng của chính nó (BE #490)
  const units = useSkuUnits(
    productId,
    variant.variantId,
    can(PRODUCT_PERMISSIONS.read) && !ownedSku,
  );
  const lookup = units.data && !ownedSku ? cartonOf(units.data) : null;
  const { steps, current } = variantLifecycleSteps(variant);

  const facts: [key: string, label: string, value: ReactNode][] = [
    [
      "product",
      TEXT.product,
      <Link
        key="link"
        href={ADMIN_ROUTES.products.detail(productId)}
        className="text-accent-text hover:underline"
      >
        {productName}
      </Link>,
    ],
    ...variant.options.map((option): [string, string, ReactNode] => [
      option.attributeId,
      axes.data?.find((axis) => axis.attributeId === option.attributeId)?.name ?? TEXT.option,
      option.label,
    ]),
  ];
  if (lookup)
    facts.push([
      "carton",
      TEXT.unitsPerCarton,
      lookup.kind === "carton" ? formatNumber(lookup.carton.factor) : TEXT.noCarton,
    ]);
  facts.push(
    ["default", TEXT.defaultVariant, variant.defaultVariant ? TEXT.yes : TEXT.no],
    ["rotatable", V.rotatable, variant.rotatable ? TEXT.yes : TEXT.no],
  );
  // Docs 01 §4.9: ngừng theo sản phẩm (tự về khi sản phẩm xuất bản lại) hay ngừng riêng
  if (variant.status === VARIANT_STATUS.UNPUBLISHED && variant.unpublishedCause)
    facts.push(["cause", L.causeLabel, L.cause[variant.unpublishedCause]]);
  if (variant.obsoletedAt)
    facts.push(["obsoletedAt", TEXT.obsoletedAt, formatDateTime(variant.obsoletedAt)]);
  const spans = rowFillSpans(facts.length);
  const missing = customizable ? TEXT.cartonMissingCustom : TEXT.cartonMissing;

  return (
    <>
      <ProfileFrame
        label={TEXT.profile}
        head={
          <LifecycleSteps
            label={TEXT.lifecycle}
            steps={steps.map((step) => statusLabelVi(step, "sku") ?? step)}
            current={current}
            endTone={obsolete ? "muted" : undefined}
          />
        }
        actions={
          // UI-only — BE re-check `product-variants:UPDATE` và trạng thái
          can(VARIANT_PERMISSIONS.update) && !obsolete && acceptsChanges ? (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={onEdit}>
              <Pencil className="size-3.5" aria-hidden />
              {TEXT.edit}
            </Button>
          ) : undefined
        }
        // Không có nút nào vì trạng thái sản phẩm: nói lý do thay vì để người dùng tự đoán
        footer={!acceptsChanges && <p className="text-ink-tertiary text-xs">{V.lockedHint}</p>}
      >
        {facts.map(([key, label, value], index) => (
          <ProfileFact key={key} label={label} span={spans[index]}>
            {value}
          </ProfileFact>
        ))}
      </ProfileFrame>
      {lookup && lookup.kind !== "carton" && !obsolete && (
        <Notice tone="warning" className="mb-5">
          {lookup.kind === "ambiguous" ? TEXT.cartonAmbiguous : missing}
        </Notice>
      )}
    </>
  );
}
