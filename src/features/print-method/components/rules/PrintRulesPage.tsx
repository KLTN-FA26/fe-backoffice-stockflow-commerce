"use client";

import { useEffect, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { SearchX, ScanSearch } from "lucide-react";

import {
  ADMIN_ROUTES,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS,
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_PERMISSIONS,
  PRINT_RULES_LABELS as R,
  PRODUCT_PERMISSIONS,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { printMethodActions } from "@/features/print-method/lifecycle";
import { useEffectiveRules } from "@/features/print-method/rules-queries";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { Notice } from "@/components/shared/Notice";

import { HistoryLink } from "../history/HistoryLink";
import { optionColumns } from "./EffectiveTemplateCard";
import { VariantPrintRules } from "./VariantPrintRules";

const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/** Bảng lựa chọn in còn trống (chưa tra / đang tra / không có quy cách): giữ header, lời nhắn trong thân bảng. */
function EmptyOptions({
  title,
  description,
  notFound,
}: {
  title: string;
  description?: string;
  notFound?: boolean;
}) {
  return (
    <DataTable
      data={[]}
      columns={optionColumns(null)}
      rowKey={(o) => `${o.methodCode}|${o.printLayout}`}
      emptyState={
        <EmptyState
          className={IN_TABLE}
          icon={notFound ? <SearchX className="size-8" /> : <ScanSearch className="size-8" />}
          title={title}
          description={description}
        />
      }
    />
  );
}

function PrintRulesContent() {
  const can = usePermissionChecker();
  const actions = printMethodActions(can);
  // Trang cấu hình in đòi cả quyền xem sản phẩm (Điều phối không có) — thiếu thì không mời bấm vào trang 403
  const canOpenConfig =
    can(CUSTOMIZATION_TEMPLATE_PERMISSIONS.read) &&
    can(PRODUCT_PERMISSIONS.viewPage) &&
    can(PRODUCT_PERMISSIONS.read);
  const [sku, setSku] = useQueryState("sku", parseAsString.withDefault(""));
  // Ô tìm như các trang danh sách: gõ xong (300 ms) thì tra; SKU trên URL để F5 / gửi link giữ nguyên.
  const [typed, setTyped] = useState(sku);
  const settled = useDebouncedValue(typed, 300).trim();
  useEffect(() => {
    if (settled !== sku) void setSku(settled || null);
  }, [settled, sku, setSku]);
  const query = useEffectiveRules(sku.toUpperCase());
  const notFound = query.error instanceof ApiError && query.error.status === 404;

  return (
    <div className="surface-soft surface-compact space-y-4">
      <h1 className="sr-only">{R.title}</h1>
      <ListToolbar
        search={typed}
        onSearchChange={setTyped}
        searchPlaceholder={R.skuPlaceholder}
        summaryItems={[
          {
            label: R.skuLabel,
            value: sku ? sku.toUpperCase() : P.unused,
            active: Boolean(sku),
            onClear: () => setTyped(""),
          },
        ]}
        onResetAll={() => setTyped("")}
        resetDisabled={!sku}
        controlsIn="summary"
      />
      {!sku && <EmptyOptions title={R.prompt} description={R.promptDescription} />}
      {sku && query.isPending && <EmptyOptions title={R.loading} />}
      {notFound && <EmptyOptions title={R.notFound} description={R.notFoundDescription} notFound />}
      {query.isError && !notFound && (
        <Notice tone="danger">{printMethodErrorMessage(query.error)}</Notice>
      )}
      {query.data && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-ink-primary text-[0.8125rem]">
              <span className="font-[family-name:var(--font-mono)]">{query.data.sku}</span>
              {query.data.variantName && (
                <span className="text-ink-secondary"> · {query.data.variantName}</span>
              )}
            </p>
            <HistoryLink filter={{ variant: query.data.variantId }} />
          </div>
          <VariantPrintRules
            rules={query.data}
            canEdit={actions.edit}
            configHref={
              query.data.productId && canOpenConfig
                ? ADMIN_ROUTES.products.printConfig(query.data.productId, query.data.variantId)
                : null
            }
          />
        </>
      )}
    </div>
  );
}

/** Tra quy cách + ngoại lệ (FE-02 §B3, §B5): xem cần `product-print-methods:VIEW_PAGE`; sửa ngoại lệ cần UPDATE. */
export function PrintRulesPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]}>
      <PrintRulesContent />
    </PermissionBoundary>
  );
}
