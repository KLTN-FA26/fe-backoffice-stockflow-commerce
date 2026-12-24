"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";
import {
  FACT_CODE_CLASS,
  FACT_LABEL_CLASS,
  FACT_VALUE_CLASS,
} from "@/components/shared/fact-classes";

import { taxClassLabel } from "../../selectors";
import { MatrixPreviewBox } from "../MatrixPreviewBox";

import type { MatrixPreview } from "../../axes-draft";
import type { BrandDto, ProductDraftFormValues } from "../../schemas";
import type { ProductWizard } from "./useProductWizard";

const L = UI_LABELS.product;

/** Bước rà soát: tóm tắt thông tin + checklist lỗi theo bước + ma trận sẽ tạo. */
export function ProductReviewStep({
  wizard,
  values,
  brands,
  isEditing,
  matrix,
}: {
  wizard: ProductWizard;
  values: ProductDraftFormValues;
  brands: readonly BrandDto[];
  isEditing: boolean;
  /** Ma trận của các trục đã chọn; `null` = không chọn trục (một biến thể mặc định). */
  matrix: MatrixPreview | null;
}) {
  const items: [string, string, boolean?][] = [
    // Mã hiện viết hoa như BE lưu (`ProductWebMapper`: code.toUpperCase()) và như SKU xem trước
    [L.wizard.fields.productCode, values.productCode.trim().toUpperCase() || "—", true],
    [L.wizard.fields.name, values.name || "—"],
    [L.edit.fields.brandId, brands.find((b) => b.brandId === values.brandId)?.name ?? "—"],
    [L.edit.fields.taxClass, taxClassLabel(values.taxClass)],
  ];
  return (
    <section className="border-border-default bg-bg-surface space-y-4 rounded-(--section-radius) border p-4 shadow-(--card-shadow)">
      <div>
        <h2 className="text-ink-primary text-sm font-semibold">
          {isEditing ? "Rà soát trước khi lưu" : "Rà soát trước khi tạo"}
        </h2>
        <p className="text-ink-secondary mt-1 text-xs">
          {isEditing
            ? "Chỉ lưu thông tin chung và mô tả."
            : "Sản phẩm và quy cách được tạo ở trạng thái Nháp."}
        </p>
      </div>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([label, value, mono]) => (
          <div
            key={label}
            className="border-border-default bg-bg-subtle rounded-[var(--r-sm)] border px-3 py-2"
          >
            <dt className={FACT_LABEL_CLASS}>{label}</dt>
            <dd className={cn(FACT_VALUE_CLASS, "mt-1", mono && FACT_CODE_CLASS)}>{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-1 text-[0.8125rem]">
        {wizard.steps
          .filter((s) => s.key !== "review")
          .map((step) => {
            const issues = wizard.issues.get(step.key) ?? [];
            return (
              <li
                key={step.key}
                className={cn(
                  "flex items-start gap-2",
                  issues.length ? "text-danger" : "text-ink-secondary",
                )}
              >
                {issues.length ? (
                  <CircleAlert className="mt-0.5 size-3.5" />
                ) : (
                  <CheckCircle2 className="text-positive mt-0.5 size-3.5" />
                )}
                <span>
                  {step.label}
                  {issues.length > 0 && `: ${issues.join("; ")}`}
                </span>
              </li>
            );
          })}
      </ul>
      {isEditing ? (
        <p className="text-ink-tertiary text-[0.8125rem]">
          Trục quy cách và SKU không đổi ở đây — sửa ở trang chi tiết sản phẩm.
        </p>
      ) : matrix ? (
        <MatrixPreviewBox preview={matrix} />
      ) : (
        <p className="text-ink-tertiary text-[0.8125rem]">
          Không có trục — tạo một quy cách mặc định với SKU = mã sản phẩm.
        </p>
      )}
    </section>
  );
}
