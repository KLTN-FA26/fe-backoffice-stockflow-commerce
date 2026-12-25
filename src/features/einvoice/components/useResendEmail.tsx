"use client";

import { useState } from "react";

import { EINVOICE_RESEND_EMAIL_PERMISSION } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { useCan } from "@/lib/auth/components/Can";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { resendEmailErrorMessage } from "../errors";
import { useResendEInvoiceEmail } from "../mutations";

const L = EINVOICE_LABELS.resend;

/**
 * "Gửi lại hoá đơn qua e-mail" (BE `POST /einvoices/{id}/email`, audit r2 einvoice M-1; HĐ-8): hoá đơn phát hành lúc khách
 * chưa có e-mail nhận hoá đơn — Sale ghi e-mail vào hồ sơ pháp lý rồi gửi lại; hoặc thư trước đi tới địa chỉ đã sửa. Thư đi
 * tới e-mail nhận hoá đơn HIỆN TẠI của khách; BE trả địa chỉ đó (`sent`).
 *
 * Quyền riêng `einvoice-mails:UPDATE` (QUYET-DINH F1), không phải quyền sửa hồ sơ pháp lý: Kế toán không sửa hồ sơ mà vẫn gửi
 * lại được. UI-only — BE kiểm lại. The look is the caller's: `ResendEmailButton`, or an item under the invoice's arrow. Once
 * that menu is closed the item is gone, so what became of it (`error`, `sent`) is said by the caller, outside the menu.
 */
export function useResendEmail({
  einvoiceId,
  invoiceLabel,
  confirm: askFirst = true,
}: {
  einvoiceId: string;
  /** Số / mã hoá đơn cho câu xác nhận; vắng (từ thông báo) → "hoá đơn này". */
  invoiceLabel?: string;
  /** Hỏi xác nhận trước khi gửi (mặc định); lỗi khi không hỏi hiện ở `error`. */
  confirm?: boolean;
}) {
  const allowed = useCan(EINVOICE_RESEND_EMAIL_PERMISSION);
  const resend = useResendEInvoiceEmail();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = () =>
    resend.mutate(
      { id: einvoiceId },
      {
        onSuccess: (result) => {
          setSentTo(result.recipient ?? "");
          setConfirming(false);
          setError(null);
        },
        onError: (failure) => setError(resendEmailErrorMessage(failure)),
      },
    );
  const start = () => {
    setError(null);
    if (askFirst) setConfirming(true);
    else send();
  };
  const close = () => {
    setConfirming(false);
    setError(null);
  };

  return {
    allowed,
    start,
    busy: resend.isPending,
    /** Inside the dialog while it is open. */
    error: confirming ? null : error,
    sent: sentTo === null ? null : L.requested(sentTo),
    dialog: confirming && (
      <ConfirmDialog
        open
        onOpenChange={(open) => !open && close()}
        title={L.title}
        description={L.description(invoiceLabel)}
        confirmLabel={EINVOICE_LABELS.actions.resendEmail}
        variant="default"
        closeOnConfirm={false}
        loading={resend.isPending}
        error={error}
        onConfirm={send}
      />
    ),
  };
}
