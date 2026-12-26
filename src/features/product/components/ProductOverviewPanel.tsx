"use client";

import { formatDate } from "@/lib/format/date";
import { countVariantsByStatus, taxClassLabel } from "@/features/product";
import { FACT_CODE_CLASS, FACT_LABEL_CLASS } from "@/components/shared/fact-classes";
import { ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";
import { RichTextView } from "@/components/shared/RichTextView";

import { historyActorLabel } from "../lifecycle-labels";

import { ProductLifecycleStepper } from "./ProductLifecycleSteps";

import type { ReactNode } from "react";
import type { Product, Variant } from "@/features/product";

const TYPE_LABEL: Record<Product["type"], string> = {
  Standard: "Tiêu chuẩn",
  Customizable: "In theo thiết kế khách",
};

/**
 * Whoever created the product, as the server keeps it: the sign-in name (the user's id when they have none), never their
 * full name, so the fact is called an account. A job reads "Hệ thống". A long id is cut to fit; the whole is its tooltip.
 */
function CreatorAccount({ id }: { id: string }) {
  const label = historyActorLabel(id);
  if (label !== id) return label;
  return (
    <span title={id} className={FACT_CODE_CLASS}>
      {id.length > 13 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id}
    </span>
  );
}

/**
 * Khung hồ sơ sản phẩm (như bản ghi master của ERP): đầu khung là vòng đời nằm ngang + nút sửa bên
 * phải; dưới là bảng thông số 4 cột kiểu Summary của AWS Console (nhãn nhỏ + giá trị, ngăn bằng vạch
 * mảnh) và mô tả. Gom "Thông tin chung", "Mô tả", "Vòng đời" và "Tổng quan biến thể" trước nằm rải.
 */
export function ProductOverviewPanel({
  product,
  variants,
  actions,
}: {
  product: Product;
  variants: readonly Variant[];
  /** Nút sửa ở bên phải đầu khung (vd "Chỉnh sửa sản phẩm" khi còn Nháp). */
  actions?: ReactNode;
}) {
  const counts = countVariantsByStatus(variants);
  return (
    <ProfileFrame
      label="Hồ sơ sản phẩm"
      head={<ProductLifecycleStepper product={product} />}
      actions={actions}
      footer={
        <>
          <p className={`${FACT_LABEL_CLASS} mb-1`}>Mô tả</p>
          {/* Mô tả là HTML của Tiptap (ADR-0013) — RichTextView lọc lại trước khi hiện */}
          <RichTextView html={product.description} />
        </>
      }
    >
      <ProfileFact label="Thương hiệu">{product.brand || "—"}</ProfileFact>
      <ProfileFact label="Thuế">{taxClassLabel(product.taxClass)}</ProfileFact>
      <ProfileFact label="Loại sản phẩm">{TYPE_LABEL[product.type]}</ProfileFact>
      <ProfileFact label="Quy cách">
        {counts.PUBLISHED} đã xuất bản / {variants.length}
      </ProfileFact>
      <ProfileFact label="Ngày tạo">{formatDate(product.createdAt)}</ProfileFact>
      <ProfileFact label="Tài khoản tạo">
        <CreatorAccount id={product.createdBy} />
      </ProfileFact>
      {/* Ô cuối trải hai cột: hàng nào cũng đủ ở 2 lẫn 4 cột */}
      <ProfileFact label="Ngày xuất bản" span={2}>
        {product.publishedAt ? formatDate(product.publishedAt) : "Chưa xuất bản"}
      </ProfileFact>
    </ProfileFrame>
  );
}
