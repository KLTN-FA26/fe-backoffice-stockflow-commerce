"use client";

import { FilePlus2, FileText } from "lucide-react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { useCan } from "@/lib/auth/components/Can";
import { useOpenSupplementAction } from "@/lib/references/quote-supplements";

import { ActionTrigger } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

import type { SupplementRefusalReason } from "@/constants/quote-amendments";

/**
 * "Lập báo giá bổ sung" (flow audit 2026-12-03 §6.1; BE `POST /quotes/{baseQuoteId}/supplements`, `sales-quotes:CREATE`)
 * trên báo giá đã thành đơn và trên đơn đó, khi chưa ai ký hợp đồng. Đã có báo giá bổ sung đang mở → nút mở nó thay vì lập
 * cái thứ hai. FE thấy trước BE sẽ từ chối (`refusal`, báo giá cũ không dự án) → nút tắt, lý do ngay dưới.
 * UI-only: Backend phải re-check (409 `QUOTE_SUPPLEMENT_NOT_ALLOWED`) — lỗi hiện bằng `errorMessage` của màn gọi.
 * `asMenuItem` (menu "⋯" của đơn): lý do tắt nằm dưới nhãn của mục, lỗi BE báo bằng toast vì menu đã đóng.
 */
export function SupplementQuoteAction({
  baseQuoteId,
  openSupplement,
  noProject = false,
  refusal,
  errorMessage,
  asMenuItem = false,
}: {
  baseQuoteId: string;
  baseQuoteNumber: string;
  openSupplement?: { quoteId: string; quoteNumber: string; status: string | null } | null;
  noProject?: boolean;
  refusal: SupplementRefusalReason | null;
  errorMessage: (error: unknown) => string;
  asMenuItem?: boolean;
}) {
  const router = useRouter();
  const canCreate = useCan(QUOTE_PERMISSIONS.create);
  const action = useOpenSupplementAction();
  if (!canCreate) return null;
  const open = openSupplement;
  if (open)
    return (
      <ActionTrigger
        icon={FileText}
        label={asMenuItem ? L.openAction : L.openExisting(open.quoteNumber)}
        hint={asMenuItem ? open.quoteNumber : undefined}
        href={
          open.status === "DRAFT"
            ? ADMIN_ROUTES.quotes.edit(open.quoteId)
            : ADMIN_ROUTES.quotes.detail(open.quoteId)
        }
      />
    );
  const reason = noProject ? L.noProject : refusal ? L.refusals[refusal] : null;
  const trigger = (
    <ActionTrigger
      icon={FilePlus2}
      label={L.action}
      disabled={!!reason}
      loading={action.isPending}
      title={reason ?? undefined}
      hint={asMenuItem ? (reason ?? undefined) : undefined}
      onClick={() =>
        action.open(
          baseQuoteId,
          (supplement) => {
            toast.success(L.opened(supplement.quoteNumber));
            router.push(ADMIN_ROUTES.quotes.edit(supplement.id));
          },
          asMenuItem ? (error) => toast.error(errorMessage(error)) : undefined,
        )
      }
    />
  );
  if (asMenuItem) return trigger;
  return (
    <div className="flex flex-col items-end gap-1">
      {trigger}
      {reason && <p className="text-ink-tertiary max-w-72 text-right text-xs">{reason}</p>}
      {action.isError && (
        <p role="alert" className="text-danger max-w-72 text-right text-xs">
          {errorMessage(action.error)}
        </p>
      )}
    </div>
  );
}
