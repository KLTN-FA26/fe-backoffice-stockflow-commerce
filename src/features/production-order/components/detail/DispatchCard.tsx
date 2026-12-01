"use client";

import { useState } from "react";
import { Download, Send } from "lucide-react";

import { PRODUCER_CHANNEL_LABELS, PRODUCTION_LABELS } from "@/constants";
import { openLink } from "@/lib/files/open-blob";
import { formatDateTime } from "@/lib/format/date";

import { getSlipLink } from "@/features/production-order/api";
import { productionOrderErrorMessage } from "@/features/production-order/errors";

import { Button } from "@/components/ui/button";

import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { DispatchMessagesTable } from "./DispatchMessagesTable";

import type { ProductionOrder, ProductionOrderDispatch } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.dispatch;

/**
 * "Gửi cho đơn vị sản xuất" (docs 17 §4.3 bước 7, BR-23): kênh, phiếu PDF đã gửi (link vài phút, kiểm phiếu còn đúng
 * bản đã gửi) và lịch sử mail. `canResend` từ lifecycle (kênh Email, đã gửi, còn mở).
 */
export function DispatchCard({
  order,
  dispatch,
  canResend,
}: {
  order: ProductionOrder;
  dispatch: ProductionOrderDispatch;
  canResend: boolean;
}) {
  const [resending, setResending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openSlip = async () => {
    setOpening(true);
    setError(null);
    try {
      // Link là thông tin xác thực ngắn hạn: mở ngay, không lưu
      openLink(await getSlipLink(order.id));
    } catch (failure: unknown) {
      setError(productionOrderErrorMessage(failure));
    } finally {
      setOpening(false);
    }
  };
  const messages = dispatch.messages.items;

  const recipient = messages.find((m) => m.recipient)?.recipient;
  const facts: [string, string][] = [
    [L.channel, PRODUCER_CHANNEL_LABELS[dispatch.channel]],
    ...(recipient ? [[L.recipient, recipient] as [string, string]] : []),
    [
      L.slip,
      dispatch.slip ? L.slipCreated(formatDateTime(dispatch.slip.createdAt)) : L.slipMissing,
    ],
  ];

  return (
    // Trong tab "Gửi đơn vị": không card / tiêu đề lặp tên tab (backoffice-erp-ui B14) — hàng tóm tắt + nút bên phải,
    // lịch sử mail là bảng
    <section aria-label={L.title} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[0.8125rem]">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-2">
              <dt className="text-ink-tertiary">{label}</dt>
              <dd className="text-ink-primary font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-2">
          {dispatch.slip && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void openSlip()}
              disabled={opening}
            >
              <Download className="text-dot-info size-3.5" aria-hidden />
              {opening ? L.downloading : L.downloadSlip}
            </Button>
          )}
          {canResend && (
            <Button type="button" variant="outline" size="sm" onClick={() => setResending(true)}>
              <Send className="text-dot-info size-3.5" aria-hidden />
              {L.resend}
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
      {dispatch.channel === "PDF" ? (
        <p className="text-ink-tertiary text-xs">{L.pdfChannelHint}</p>
      ) : (
        <DispatchMessagesTable messages={messages} />
      )}
      {resending && (
        <ConfirmActionDialog kind="resend" order={order} onClose={() => setResending(false)} />
      )}
    </section>
  );
}
