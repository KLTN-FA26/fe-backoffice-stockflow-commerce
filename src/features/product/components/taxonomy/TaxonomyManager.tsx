"use client";

import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { PRODUCT_TAXONOMY_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { BrandFormDialog } from "./BrandFormDialog";
import { BrandList } from "./BrandList";

const L = UI_LABELS.taxonomy;

/**
 * Màn `/admin/taxonomy` — thương hiệu sản phẩm (BE `ProductTaxonomyController`). Danh mục đã bỏ
 * (docs open-questions A12, chốt 2026-12-10): sản phẩm đã là nhóm của các quy cách.
 */
export function TaxonomyManager() {
  const can = usePermissionChecker();
  const [creating, setCreating] = useState(false);
  // UI-only — Backend phải re-check (@RequiresPermission product-taxonomy:CREATE, HOP-DONG-API-1 §B1/§E11)
  const canCreate = can(PRODUCT_TAXONOMY_PERMISSIONS.create);

  return (
    // Giao diện kiểu Vercel như trang danh sách sản phẩm (globals.css `.surface-soft`)
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {/* Nút tạo mới nằm trên thanh breadcrumb (backoffice-erp-ui A1) */}
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            onClick={() => setCreating(true)}
            aria-label={`Tạo mới ${L.brandNoun}`}
            tooltip={L.createBrand}
          />
        </HeaderActions>
      )}
      <BrandList />
      <BrandFormDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
