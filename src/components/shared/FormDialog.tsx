"use client";

import { cn } from "cn";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { CodeText } from "./CodeText";
import { LayeredDialogContent } from "./LayeredDialogContent";

/** Nút viền ở chân hộp thoại: "Huỷ", và "Đóng" khi hộp chỉ để xem / báo kết quả. */
const QUIET_BUTTON = "border-border-strong bg-bg-surface text-ink-primary hover:bg-bg-muted";

/**
 * Khung dialog có form — cùng kiểu với `ConfirmDialog` (header viền dưới, body có padding, footer
 * nền `bg.subtle`). Form đặt trong con của `LayeredDialogContent`: Radix unmount khi đóng nên dữ liệu
 * đã nhập tự reset mỗi lần mở lại. Dùng chung cho thao tác PO và biến thể sản phẩm; nằm trên
 * `SlideOverPanel` nên mở được từ trong panel.
 */
export function FormDialog({
  open,
  onOpenChange,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ghi đè cỡ (vd form nhiều khối cần rộng hơn `sm:max-w-[520px]` mặc định). */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <LayeredDialogContent
        className={cn(
          "border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0 sm:max-w-[520px]",
          className,
        )}
      >
        {children}
      </LayeredDialogContent>
    </Dialog>
  );
}

export function FormDialogBody({
  title,
  description,
  submitLabel,
  cancelLabel = "Huỷ",
  canSubmit,
  isPending,
  error,
  danger = false,
  hideCancel = false,
  readOnly = false,
  reserveError = false,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  /** Vắng → không hiện câu mô tả (tên hộp thoại + nút đã đủ rõ); trình đọc màn hình vẫn nghe tiêu đề. */
  description?: string;
  submitLabel: string;
  /** "Quay lại" khi chính nút gửi là một việc huỷ ("Huỷ đơn"), để không đứng cạnh một nút "Huỷ" khác nghĩa. */
  cancelLabel?: string;
  canSubmit: boolean;
  isPending: boolean;
  /** Lỗi từ server (đã map tiếng Việt) — hiện ngay trong dialog, form giữ nguyên. */
  error: string | null;
  danger?: boolean;
  /** Hộp thoại chỉ báo kết quả / lịch sử: còn một nút "Đóng" kiểu viền, không có nút Huỷ. */
  hideCancel?: boolean;
  /** Chỉ xem (thiếu quyền sửa): khoá mọi ô qua `fieldset disabled`, footer chỉ còn nút Đóng. */
  readOnly?: boolean;
  /** Giữ sẵn chỗ một dòng cho lỗi server: hộp thoại có chiều cao cố định (các ô đã chừa dòng lỗi) không nhảy khi lỗi hiện. */
  reserveError?: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  return (
    <form
      // Form là grid item của DialogContent: thiếu min-w-0 thì bảng / lưới rộng bên trong đẩy form tràn khỏi khung.
      // Cao tối đa bằng màn hình (trừ lề): tiêu đề và chân (nút Lưu / Huỷ) đứng yên, chỉ phần thân cuộn — form dài
      // (vd Sửa loại xe) không còn mất tiêu đề và nút Lưu ra ngoài màn.
      className="flex max-h-[calc(100dvh-2rem)] min-h-0 min-w-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        // Sự kiện React lan qua portal theo cây component: hộp thoại mở từ trong một form khác (ô ma trận trong form
        // cách in) mà không chặn thì form ngoài cũng nhận submit và chạy luồng lưu của nó.
        e.stopPropagation();
        if (canSubmit && !isPending && !readOnly) onSubmit();
      }}
    >
      <DialogHeader className="border-border-default shrink-0 border-b px-[18px] py-4">
        <DialogTitle className="text-ink-primary font-[family-name:var(--font-display)] text-[1.05rem] leading-tight font-semibold">
          {title}
        </DialogTitle>
      </DialogHeader>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-[18px] py-[18px]">
        <DialogDescription
          className={description ? "text-ink-secondary text-[0.875rem] leading-relaxed" : "sr-only"}
        >
          <CodeText>{description ?? title}</CodeText>
        </DialogDescription>
        {readOnly ? (
          <fieldset disabled className="m-0 min-w-0 space-y-3 border-0 p-0">
            {children}
          </fieldset>
        ) : (
          children
        )}
        {error ? (
          <p
            role="alert"
            className={cn("text-danger text-[0.8125rem]", reserveError && "min-h-5 leading-5")}
          >
            {error}
          </p>
        ) : (
          reserveError && <p aria-hidden="true" className="min-h-5" />
        )}
      </div>
      <DialogFooter className="surface-soft surface-compact border-border-default bg-bg-subtle mx-0 mb-0 shrink-0 rounded-b-[var(--r-xl)] border-t px-[18px] py-[14px]">
        {!hideCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            // Đang gửi thì không huỷ được (giống ConfirmDialog) — khoá luôn để không trông như bấm được
            disabled={isPending}
            className={cn(
              "h-(--action-h) rounded-(--action-radius) px-(--action-px)",
              QUIET_BUTTON,
            )}
          >
            {readOnly ? "Đóng" : cancelLabel}
          </Button>
        )}
        {!readOnly && (
          <Button
            type="submit"
            // Nút nền đậm dành cho việc cần làm; "Đóng" của hộp kết quả là nút viền như khi chỉ xem
            variant={danger ? "destructive" : hideCancel ? "outline" : "default"}
            disabled={!canSubmit || isPending}
            className={cn(
              "h-(--action-h) rounded-(--action-radius) px-(--action-px) disabled:opacity-50",
              hideCancel && !danger && QUIET_BUTTON,
            )}
          >
            {isPending && <Loader2 className="size-3.5 animate-spin" />}
            {submitLabel}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}
