"use client";

import { Toaster as SonnerToaster, toast as sonnerToast } from "sonner";
import { CheckCircle, XCircle, AlertTriangle, Info } from "lucide-react";

import { TOAST_DURATION_MS } from "@/constants";

import { ActionToastFrame, ToastActionButton } from "./ToastAction";

import type { ReactNode } from "react";
import type { ToastActionSpec } from "./ToastAction";

/* -------------------------------------------------------------------------- */
/*  Custom toast renderer — match components-preview.html §Feedback           */
/*  .toast: border-left 3px solid tone, bg-surface, shadow-lg, r-md          */
/* -------------------------------------------------------------------------- */

const TONE_STYLES = {
  success: {
    borderColor: "var(--positive)",
    icon: <CheckCircle className="text-positive size-4 shrink-0" />,
  },
  error: {
    borderColor: "var(--danger)",
    icon: <XCircle className="text-danger size-4 shrink-0" />,
  },
  warning: {
    borderColor: "var(--warning)",
    icon: <AlertTriangle className="text-warning size-4 shrink-0" />,
  },
  info: { borderColor: "var(--info)", icon: <Info className="text-info size-4 shrink-0" /> },
} as const;

type ToastTone = keyof typeof TONE_STYLES;

function ToastContent({
  tone,
  title,
  description,
  footer,
}: {
  tone: ToastTone;
  title: string;
  description?: string;
  /** Nút việc kế tiếp (toast có `action`). */
  footer?: ReactNode;
}) {
  const { borderColor, icon } = TONE_STYLES[tone];
  return (
    <div
      className="border-border-default bg-bg-surface flex items-start gap-2.5 rounded-[var(--r-md)] border px-3.5 py-3 font-sans shadow-[var(--sh-lg)]"
      style={{ borderLeft: `3px solid ${borderColor}` }}
    >
      {icon}
      {/* Mã dài (task, LPN, SKU) tự xuống dòng trong khung thay vì bị cắt */}
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="text-ink-primary text-[0.8125rem] font-semibold">{title}</div>
        {description && <div className="text-ink-secondary mt-0.5 text-xs">{description}</div>}
        {footer}
      </div>
    </div>
  );
}

/**
 * Toast system — wraps sonner. Render <ToastProvider /> once in root layout.
 * Toast style matches components-preview.html: left-border tone, icon, title + message.
 * Góc dưới phải (WF4 UX S01-10): góc trên phải đè lên đường dẫn đầu trang và chuông thông báo.
 */
export function ToastProvider() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        unstyled: true,
        className: "w-full",
        duration: TOAST_DURATION_MS.default,
      }}
    />
  );
}

/**
 * `id`: toast mới cùng id thay toast cũ thay vì chồng thêm (vd giữ phím lặp lại cùng một cảnh báo; toast có nút đặt
 * `${loại}:${idĐốiTượng}` để chỉ có một toast việc kế tiếp cho mỗi đối tượng).
 * `action`: nút "việc kế tiếp" — bấm chuyển tới `href` (dựng lúc tạo toast). Toast có nút nằm lâu bằng `attention`, dừng
 * đếm khi rê chuột / focus trong toast / tab ẩn; tắt toast (X, vuốt, hết giờ) không chuyển trang.
 */
export interface ToastOptions {
  id?: string;
  action?: ToastActionSpec;
}

export type { ToastActionSpec };

/** Mỗi lần tạo toast có nút một số mới → toast cùng id được dựng lại và đếm giờ lại từ đầu. */
let actionToastToken = 0;

function fireToast(tone: ToastTone, title: string, description?: string, options?: ToastOptions) {
  const { action, ...sonnerOptions } = options ?? {};
  if (!action) {
    sonnerToast.custom(() => <ToastContent tone={tone} title={title} description={description} />, {
      duration:
        tone === "error" || tone === "warning"
          ? TOAST_DURATION_MS.attention
          : TOAST_DURATION_MS.default,
      ...sonnerOptions,
    });
    return;
  }
  actionToastToken += 1;
  const token = actionToastToken;
  sonnerToast.custom(
    (toastId) => (
      <ActionToastFrame key={token} toastId={toastId} durationMs={TOAST_DURATION_MS.attention}>
        <ToastContent
          tone={tone}
          title={title}
          description={description}
          footer={<ToastActionButton toastId={toastId} action={action} />}
        />
      </ActionToastFrame>
    ),
    // Giờ đóng do `ActionToastFrame` giữ (dừng được khi focus); sonner không tự đóng
    { ...sonnerOptions, duration: Infinity },
  );
}

export const toast = {
  success: (title: string, description?: string, options?: ToastOptions) =>
    fireToast("success", title, description, options),
  error: (title: string, description?: string, options?: ToastOptions) =>
    fireToast("error", title, description, options),
  warning: (title: string, description?: string, options?: ToastOptions) =>
    fireToast("warning", title, description, options),
  info: (title: string, description?: string, options?: ToastOptions) =>
    fireToast("info", title, description, options),
};
