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
 * trong menu của báo giá đã thành đơn và của đơn đó, khi chưa ai ký hợp đồng. Đã có báo giá bổ sung đang mở → mục này mở
 * nó thay vì lập cái thứ hai. FE thấy trước BE sẽ từ chối (`refusal`, báo giá cũ không dự án) → mục tắt, lý do ngay dưới nhãn.
 * UI-only: Backend phải re-check (409 `QUOTE_SUPPLEMENT_NOT_ALLOWED`) — lỗi báo bằng toast (`errorMessage` của màn gọi) vì
 * menu đã đóng.
 */
export function SupplementQuoteAction({
  baseQuoteId,
  openSupplement,
  noProject = false,
  refusal,
  errorMessage,
}: {
  baseQuoteId: string;
  openSupplement?: { quoteId: string; quoteNumber: string; status: string | null } | null;
  noProject?: boolean;
  refusal: SupplementRefusalReason | null;
  errorMessage: (error: unknown) => string;
}) {
  const router = useRouter();
  const canCreate = useCan(QUOTE_PERMISSIONS.create);
  const action = useOpenSupplementAction();
  if (!canCreate) return null;
  if (openSupplement)
    return (
      <ActionTrigger
        icon={FileText}
        label={L.openAction}
        hint={openSupplement.quoteNumber}
        href={
          openSupplement.status === "DRAFT"
            ? ADMIN_ROUTES.quotes.edit(openSupplement.quoteId)
            : ADMIN_ROUTES.quotes.detail(openSupplement.quoteId)
        }
      />
    );
  const reason = noProject ? L.noProject : refusal ? L.refusals[refusal] : null;
  return (
    <ActionTrigger
      icon={FilePlus2}
      label={L.action}
      disabled={!!reason}
      loading={action.isPending}
      title={reason ?? undefined}
      hint={reason ?? undefined}
      onClick={() =>
        action.open(
          baseQuoteId,
          (supplement) => {
            toast.success(L.opened(supplement.quoteNumber));
            router.push(ADMIN_ROUTES.quotes.edit(supplement.id));
          },
          (error) => toast.error(errorMessage(error)),
        )
      }
    />
  );
}
