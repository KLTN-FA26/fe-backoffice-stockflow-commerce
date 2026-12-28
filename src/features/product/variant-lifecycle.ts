/**
 * Quy cách (biến thể) — vòng đời + gate thao tác theo mã quyền thật. Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời
 * mới), BE `VariantStatus#canTransitionTo`. UI-only: BE kiểm lại và trả 403 / 409.
 *
 *   DRAFT → PUBLISHED | OBSOLETE
 *   PUBLISHED → UNPUBLISHED (ngừng xuất bản, không cần lý do) | OBSOLETE
 *   UNPUBLISHED → PUBLISHED | OBSOLETE
 *   OBSOLETE: kết thúc. Quy cách mặc định không ngừng dùng riêng (ngừng kinh doanh sản phẩm).
 *
 * Xuất bản / ngừng xuất bản từng quy cách: `product-products:APPROVE` (`CatalogManagementController`); xuất bản chỉ
 * khi sản phẩm PUBLISHED. Ngừng dùng: `product-variants:APPROVE` (`ProductVariantController`).
 */
import {
  PRODUCT_LIFECYCLE_LABELS,
  PRODUCT_PERMISSIONS,
  VARIANT_PERMISSIONS,
  VARIANT_STATUSES,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { VariantTransition } from "./variant-api";
import type { Variant, VariantStatus } from "./variant-schemas";

const L = PRODUCT_LIFECYCLE_LABELS.variant;

/** Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới). OBSOLETE là cuối. */
export const VARIANT_TRANSITIONS: Record<VariantStatus, readonly VariantStatus[]> = {
  DRAFT: ["PUBLISHED", "OBSOLETE"],
  PUBLISHED: ["UNPUBLISHED", "OBSOLETE"],
  UNPUBLISHED: ["PUBLISHED", "OBSOLETE"],
  OBSOLETE: [],
};

export interface VariantAction {
  readonly code: VariantTransition;
  readonly label: string;
  readonly permission: PermissionCode;
  readonly fromStatuses: readonly VariantStatus[];
  readonly destructive?: boolean;
  /** Lý do nút bị khoá (hiện cạnh nút); vắng = bấm được. */
  readonly disabledReason?: string;
}

export const VARIANT_ACTIONS: readonly VariantAction[] = [
  {
    code: "publish",
    label: L.publish,
    permission: PRODUCT_PERMISSIONS.approve,
    fromStatuses: ["DRAFT", "UNPUBLISHED"],
  },
  {
    code: "unpublish",
    label: L.unpublish,
    permission: PRODUCT_PERMISSIONS.approve,
    fromStatuses: ["PUBLISHED"],
  },
  {
    code: "obsolete",
    label: L.obsolete,
    permission: VARIANT_PERMISSIONS.approve,
    fromStatuses: ["DRAFT", "PUBLISHED", "UNPUBLISHED"],
    destructive: true,
  },
];

/**
 * @param productPublished sản phẩm đang PUBLISHED — "Xuất bản" vẫn hiện nhưng khoá kèm lý do khi chưa
 *   (BE 409 PRODUCT_NOT_PUBLISHED).
 * @param acceptsChanges BE `Product.acceptsChanges`: sản phẩm đã ngừng kinh doanh thì không thao tác nào.
 */
export function allowedVariantActions(
  variant: Pick<Variant, "status" | "defaultVariant" | "unpublishedCause">,
  can: (code: PermissionCode) => boolean,
  productPublished = true,
  acceptsChanges = true,
): readonly VariantAction[] {
  if (!acceptsChanges) return [];
  return VARIANT_ACTIONS.filter(
    (action) =>
      (action.fromStatuses.includes(variant.status) || keepsOff(action, variant)) &&
      !(action.code === "obsolete" && variant.defaultVariant) &&
      can(action.permission),
  ).map((action) =>
    action.code === "publish" && !productPublished
      ? { ...action, disabledReason: L.productNotPublished }
      : action,
  );
}

/**
 * BE `unpublishVariant`: quy cách đang ngừng DO SẢN PHẨM được "ngừng xuất bản" lần nữa để thành ngừng riêng (`OWN`) —
 * cách duy nhất giữ nó ngoài sàn khi sản phẩm xuất bản lại (docs 01 §4.9, chốt lại 2026-12-04).
 */
function keepsOff(
  action: VariantAction,
  variant: Pick<Variant, "status" | "unpublishedCause">,
): boolean {
  return (
    action.code === "unpublish" &&
    variant.status === "UNPUBLISHED" &&
    variant.unpublishedCause === "PRODUCT"
  );
}

/** Đếm theo trạng thái cho thẻ tổng quan. */
export function countVariantsByStatus(variants: readonly Variant[]): Record<VariantStatus, number> {
  const counts = Object.fromEntries(VARIANT_STATUSES.map((s) => [s, 0])) as Record<
    VariantStatus,
    number
  >;
  for (const v of variants) counts[v.status] += 1;
  return counts;
}

/**
 * Các bước vòng đời hiện trên khung hồ sơ (docs 01 §5.1): Nháp → Đã xuất bản ⇄ Ngừng xuất bản → Ngừng dùng. Quy cách đã
 * ngừng dùng chỉ kể bước chắc chắn đã qua: BE giữ `publishedAt` nhưng không giữ mốc ngừng xuất bản, và ngừng dùng được từ
 * mọi trạng thái, nên không tô "đã qua" cho bước không có dấu vết.
 */
export function variantLifecycleSteps(variant: Pick<Variant, "status" | "publishedAt">): {
  steps: readonly VariantStatus[];
  current: number;
} {
  const steps: readonly VariantStatus[] =
    variant.status === "OBSOLETE"
      ? variant.publishedAt
        ? ["DRAFT", "PUBLISHED", "OBSOLETE"]
        : ["DRAFT", "OBSOLETE"]
      : ["DRAFT", "PUBLISHED", "UNPUBLISHED", "OBSOLETE"];
  return { steps, current: steps.indexOf(variant.status) };
}
