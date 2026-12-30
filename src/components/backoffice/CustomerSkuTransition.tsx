"use client";

import { useState } from "react";
import { CircleCheck, CircleOff, CirclePause } from "lucide-react";

import { CUSTOMER_SKU_ACTION_LABELS, CUSTOMER_SKU_CONFIRM } from "@/constants";
import { customerSkuActionError, useTransitionCustomerSku } from "@/lib/references/customer-skus";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Notice } from "@/components/shared/Notice";

import type { LucideIcon } from "lucide-react";
import type { CustomerSkuAction } from "@/lib/domain/customer-sku-lifecycle";
import type { CustomerSku } from "@/lib/references/customer-skus";

export const CUSTOMER_SKU_ACTION_ICONS: Record<CustomerSkuAction, LucideIcon> = {
  activate: CircleCheck,
  block: CirclePause,
  obsolete: CircleOff,
};

/**
 * Đổi trạng thái một SKU riêng — chung cho trang khách hàng, danh sách và chi tiết SKU khách: tạm chặn và ngừng dùng hỏi
 * lại, kích hoạt lại chạy thẳng. `feedback` là hộp xác nhận và dòng lỗi, đặt một lần trên trang.
 */
export function useCustomerSkuTransition() {
  const transition = useTransitionCustomerSku();
  const [pending, setPending] = useState<{
    sku: CustomerSku;
    action: "block" | "obsolete";
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = (sku: CustomerSku, action: CustomerSkuAction) =>
    transition.mutate(
      { sku, action },
      {
        onSuccess: () => setPending(null),
        onError: (e) => setError(customerSkuActionError(e)),
      },
    );
  const start = (sku: CustomerSku, action: CustomerSkuAction) => {
    setError(null);
    if (action === "activate") run(sku, action);
    else setPending({ sku, action });
  };
  const copy = pending && CUSTOMER_SKU_CONFIRM[pending.action];

  return {
    start,
    busy: transition.isPending,
    feedback: (
      <>
        {error && !pending && (
          <Notice tone="danger" live className="mt-2 mb-4">
            {error}
          </Notice>
        )}
        <ConfirmDialog
          open={pending !== null}
          onOpenChange={(open) => !open && setPending(null)}
          title={copy && pending ? copy.title(pending.sku.sku) : ""}
          description={copy?.description ?? ""}
          confirmLabel={pending ? CUSTOMER_SKU_ACTION_LABELS[pending.action] : ""}
          variant="danger"
          loading={transition.isPending}
          closeOnConfirm={false}
          error={error}
          onConfirm={() => pending && run(pending.sku, pending.action)}
        />
      </>
    ),
  };
}
