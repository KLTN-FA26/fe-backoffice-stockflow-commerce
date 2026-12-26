"use client";

import { Mail } from "lucide-react";

import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { Button } from "@/components/ui/button";

import { useResendEmail } from "./useResendEmail";

/**
 * Nút "Gửi lại hoá đơn qua e-mail" (`useResendEmail`) trên thông báo "chưa gửi được thư" trong hộp thư (BE `sourceId`).
 * Không có quyền → không hiện. Ở đầu trang hoá đơn thì là một mục trong nút mũi tên.
 */
export function ResendEmailButton({
  einvoiceId,
  invoiceLabel,
  size = "sm",
  confirm = true,
}: {
  einvoiceId: string;
  invoiceLabel?: string;
  size?: "sm" | "xs";
  /**
   * Hỏi xác nhận trước khi gửi (mặc định). Trên thông báo trong ô thông báo thì không: hộp thoại mở ra ngoài ô sẽ đóng ô
   * (và chính nút) — gửi lại chỉ là một thư tới địa chỉ của khách, lỗi hiện ngay dưới nút.
   */
  confirm?: boolean;
}) {
  const { allowed, start, busy, error, sent, dialog } = useResendEmail({
    einvoiceId,
    invoiceLabel,
    confirm,
  });
  if (!allowed) return null;
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={size === "xs" ? "h-7 px-2 text-xs" : undefined}
        disabled={busy}
        onClick={start}
      >
        <Mail className="size-3.5" aria-hidden="true" /> {EINVOICE_LABELS.actions.resendEmail}
      </Button>
      {error && (
        <span role="alert" className="text-danger text-xs">
          {error}
        </span>
      )}
      {sent && (
        <span role="status" className="text-ink-secondary text-xs">
          {sent}
        </span>
      )}
      {dialog}
    </span>
  );
}
