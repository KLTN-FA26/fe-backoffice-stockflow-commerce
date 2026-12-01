"use client";

import { useRef } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ArrowLeft, Download, Printer, RefreshCw, X } from "lucide-react";

import { PRINT_DIALOG_LABELS as G } from "@/constants/labels-print";

import { Button } from "@/components/ui/button";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";

import type { ReactNode } from "react";
import type { PrintDialogLabels, PrintFile } from "./PrintPreviewDialog";

/**
 * Bản in toàn màn hình: thanh trên (về tuỳ chọn, tên file, Tạo lại, Tải xuống, In, Đóng) + PDF chiếm hết phần còn lại.
 * "In" mở hộp thoại in của trình duyệt cho đúng file đang xem. Cùng lớp `--z-dialog-on-drawer` với hộp tuỳ chọn nên mở
 * được từ drawer. Không chứa nghiệp vụ.
 */
export function PrintFileViewer({
  labels,
  file,
  summary,
  isPending,
  onRegenerate,
  onBack,
  onClose,
}: {
  labels: PrintDialogLabels;
  file: PrintFile;
  summary?: ReactNode;
  isPending: boolean;
  onRegenerate: () => void;
  /** Vắng → không có hộp tuỳ chọn để quay về. */
  onBack?: () => void;
  onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay className="z-(--z-dialog-on-drawer)" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="bg-bg-base fixed inset-0 z-(--z-dialog-on-drawer) flex flex-col outline-none"
        >
          <header className="border-border-default bg-bg-surface flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
            {onBack && (
              <Button type="button" variant="ghost" size="sm" onClick={onBack}>
                <ArrowLeft className="size-3.5" /> {G.back}
              </Button>
            )}
            <div className="min-w-0 flex-1 px-1">
              <DialogPrimitive.Title className="text-ink-primary truncate text-sm font-semibold">
                {labels.title}
              </DialogPrimitive.Title>
              <p className="text-ink-tertiary truncate font-mono text-xs">{file.fileName}</p>
            </div>
            {summary && (
              <span className="text-ink-secondary hidden text-[0.8125rem] tabular-nums lg:inline">
                {summary}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={onRegenerate}
            >
              <RefreshCw className={isPending ? "size-3.5 animate-spin" : "size-3.5"} />
              {labels.regenerate}
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={file.url} download={file.fileName}>
                <Download className="size-3.5" /> {labels.download}
              </a>
            </Button>
            <Button type="button" size="sm" onClick={() => frame.current?.contentWindow?.print()}>
              <Printer className="size-3.5" /> {labels.printNow}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={labels.close}
              onClick={onClose}
              className="size-8"
            >
              <X className="size-4" />
            </Button>
          </header>
          <iframe
            ref={frame}
            title={labels.preview}
            src={file.url}
            className="bg-bg-surface min-h-0 w-full flex-1"
          />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
