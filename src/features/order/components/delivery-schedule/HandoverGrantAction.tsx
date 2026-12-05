"use client";

import { useState } from "react";
import { PackageCheck, Undo2 } from "lucide-react";

import { HANDOVER_GRANT_LABELS as L } from "@/constants/labels-order";
import { HANDOVER_GRANT_REASON_MAX } from "@/constants/payment";
import { serverErrorMessage } from "@/lib/api/error-message";
import { useAuthStore } from "@/lib/auth/auth-store";
import { formatDateTime } from "@/lib/format/date";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { handoverGrantReasonSchema } from "../../handover-grant-schemas";
import { useGrantHandover, useRevokeHandover } from "../../handover-grant-mutations";
import { OrderReasonDialog } from "../OrderReasonDialog";

import type { HandoverGrant } from "@/lib/references/handover-grants";

const CHIP =
  "text-ink-primary inline-flex items-center rounded-[var(--r-sm)] bg-[color-mix(in_srgb,var(--warning)_16%,transparent)] px-1.5 py-0.5 text-xs font-medium whitespace-nowrap";
const BUTTON =
  "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted rounded-[var(--r-sm)] border px-2.5 py-1 text-xs font-medium";

/**
 * Chip "Giao trước · chưa thu" của đợt giao đã được cho giao trước; rê / focus để đọc ai cho, lúc nào, vì sao (khi đọc
 * được nhật ký cho phép). Tên người cho do BE gửi (`grantedByName`); thiếu tên mà là chính người xem thì "Bạn", không
 * bao giờ hiện id (BO-UX-6).
 */
export function HandoverGrantChip({ grant }: { grant: HandoverGrant | undefined }) {
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  if (!grant) return <span className={CHIP}>{L.chip}</span>;
  const by = grant.grantedByName ?? (grant.grantedBy === meId ? L.me : null);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className={CHIP}>
            {L.chip}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-80 space-y-0.5 text-left whitespace-normal">
          {by && (
            <p>
              {L.by}: {by}
            </p>
          )}
          <p>
            {L.at}: {formatDateTime(grant.grantedAt)}
          </p>
          <p>
            {L.reason}: {grant.reason}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface HandoverGrantActionProps {
  orderId: string;
  batch: { batchId: string; seq: number };
  /** Lần cho phép còn hiệu lực của đợt (nhật ký `payment-installments:READ`); vắng = chưa cho hoặc không đọc được. */
  grant: HandoverGrant | undefined;
  /** BE `payment.handoverGranted`: đợt đang được cho giao trước — đúng cả khi người xem không đọc được nhật ký. */
  granted: boolean;
  /**
   * BE `payment.handoverGrantable`: mọi khoản đang chặn là tiền trước giao của chính đợt, nên cho giao trước mới mở được
   * đợt. Còn tiền khi ký thì false — FE không tự suy từ `blocksHandover`.
   */
  grantable: boolean;
  /** Đợt chưa bàn giao thùng nào (`isWindowMovable`): chỉ lúc đó mới cho / huỷ được. */
  open: boolean;
  /** `sales-contracts:UPDATE` — UI-only, Backend phải re-check (409 HANDOVER_GRANT_CONFLICT). */
  canUpdate: boolean;
}

/**
 * K5 "Cho giao trước" trên một đợt giao: Sale cho một đợt chỉ còn chặn vì tiền trước giao của chính đợt được bàn giao
 * (BE `handoverGrantable`), lý do bắt buộc (hộp thoại lý do của đơn); đợt đã được cho hiện chip và "Huỷ cho phép" khi
 * chưa bàn giao. Chỉ bỏ chặn tiền trước giao của đợt đó — tiền khi ký vẫn chặn, và mọi khoản vẫn nợ, vẫn chưa thu ở mọi
 * màn. Lỗi BE (vd HANDOVER_GRANT_CONFLICT) hiện nguyên câu, không toast riêng.
 */
export function HandoverGrantAction({
  orderId,
  batch,
  grant,
  granted,
  grantable,
  open,
  canUpdate,
}: HandoverGrantActionProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const grantMutation = useGrantHandover();
  const revokeMutation = useRevokeHandover();
  const target = { orderId, batchId: batch.batchId };
  const isGranted = granted || !!grant;
  const canGrant = canUpdate && open && grantable && !isGranted;
  const canRevoke = canUpdate && open && isGranted;
  if (!isGranted && !canGrant) return null;
  return (
    <>
      {isGranted && <HandoverGrantChip grant={grant} />}
      {canGrant && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={BUTTON}
          onClick={() => {
            grantMutation.reset();
            setDialogOpen(true);
          }}
        >
          <PackageCheck className="size-3.5" /> {L.grant}
        </Button>
      )}
      {canRevoke && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={BUTTON}
          disabled={revokeMutation.isPending}
          onClick={() => revokeMutation.mutate(target)}
        >
          <Undo2 className="size-3.5" /> {L.revoke}
        </Button>
      )}
      {revokeMutation.isError && (
        <span role="alert" className="text-danger basis-full text-right text-xs">
          {serverErrorMessage(revokeMutation.error)}
        </span>
      )}
      {dialogOpen && (
        <OrderReasonDialog
          title={L.grant}
          description={L.dialogDescription(batch.seq)}
          submitLabel={L.grant}
          noteLabel={L.reason}
          noteMax={HANDOVER_GRANT_REASON_MAX}
          noteAlwaysRequired
          schema={handoverGrantReasonSchema}
          isPending={grantMutation.isPending}
          error={grantMutation.isError ? serverErrorMessage(grantMutation.error) : null}
          onSubmit={({ note }) =>
            grantMutation.mutate(
              { ...target, reason: note },
              { onSuccess: () => setDialogOpen(false) },
            )
          }
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}
