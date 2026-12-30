"use client";

import Link from "next/link";
import { Printer } from "lucide-react";

import { PRINT_RULES_LABELS as R, UI_LABELS } from "@/constants";

import { usePermissionChecker } from "@/lib/auth";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { printMethodActions } from "@/features/print-method/lifecycle";
import { useEffectiveRules } from "@/features/print-method/rules-queries";

import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { HistoryLink } from "../history/HistoryLink";
import { VariantPrintRules } from "./VariantPrintRules";

/**
 * Mục "Quy cách in" trên trang chi tiết biến thể: cùng khối với trang "Tra quy cách in" (`VariantPrintRules`), tra theo
 * SKU của chính biến thể. Thiếu `product-print-methods:READ` thì chỉ còn nút "Cấu hình in" (nếu có quyền đó); không có
 * cả hai thì không có mục này.
 */
export function VariantPrintSection({
  sku,
  configHref,
}: {
  sku: string;
  /** Trang cấu hình in của biến thể; null = người xem không mở được. */
  configHref: string | null;
}) {
  const actions = printMethodActions(usePermissionChecker());
  const query = useEffectiveRules(actions.read ? sku : "");
  if (!actions.read && !configHref) return null;

  return (
    <DetailSection
      title={R.sectionTitle}
      bare
      actions={
        <>
          {query.data && <HistoryLink filter={{ variant: query.data.variantId }} />}
          {configHref && (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={configHref}>
                <Printer className="text-dot-info size-3.5" aria-hidden />
                {UI_LABELS.product.variants.printConfigLink}
              </Link>
            </Button>
          )}
        </>
      }
    >
      {!actions.read && <p className="text-ink-tertiary text-[0.8125rem]">{R.sectionForbidden}</p>}
      {actions.read && query.isPending && (
        <Skeleton className="h-40 w-full rounded-(--section-radius)" aria-label={R.loading} />
      )}
      {query.isError && (
        <Notice tone="danger">
          {R.loadFailed} {printMethodErrorMessage(query.error)}{" "}
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="text-accent-text font-medium hover:underline"
          >
            {R.retry}
          </button>
        </Notice>
      )}
      {query.data && (
        <VariantPrintRules rules={query.data} canEdit={actions.edit} configHref={configHref} />
      )}
    </DetailSection>
  );
}
