"use client";

import { useState } from "react";
import { cn } from "cn";
import { Loader2 } from "lucide-react";

import { PRINT_DIALOG_LABELS as G } from "@/constants/labels-print";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { LayeredDialogContent } from "./LayeredDialogContent";
import { PrintFileViewer } from "./PrintFileViewer";

import type { ReactNode } from "react";

export interface PrintFile {
  url: string;
  fileName: string;
}

export interface PrintDialogLabels {
  title: string;
  generate: string;
  regenerate: string;
  printNow: string;
  download: string;
  close: string;
  /** Tên khung PDF (`title` của iframe). */
  preview: string;
}

/**
 * Luồng in tài liệu do BE dựng (PDF): hộp tuỳ chọn gọn → "Tạo" → bản in mở toàn màn hình (`PrintFileViewer`) với In /
 * Tải xuống. Từ bản in "Đổi tuỳ chọn" quay về hộp; `stale` (lựa chọn đã đổi sau khi tạo) → file cũ không mở lại được,
 * phải tạo lại — không in nhầm. Không chứa nghiệp vụ: nội dung, file, lỗi do nơi dùng đưa vào.
 */
export function PrintPreviewDialog({
  labels,
  description,
  options,
  summary,
  file,
  stale = false,
  canGenerate = true,
  isPending,
  error,
  onGenerate,
  onClose,
}: {
  labels: PrintDialogLabels;
  description: ReactNode;
  /** Các ô tuỳ chọn; vắng → hộp chỉ có mô tả + nút tạo. */
  options?: ReactNode;
  /** Dòng tóm tắt (vd số nhãn sẽ in) — ở chân hộp và trên thanh bản in. */
  summary?: ReactNode;
  file: PrintFile | null;
  stale?: boolean;
  canGenerate?: boolean;
  isPending: boolean;
  error: string | null;
  onGenerate: () => void;
  onClose: () => void;
}) {
  // Bản in đã đóng (về hộp tuỳ chọn) — file mới tạo có url khác nên tự mở toàn màn hình
  const [closedUrl, setClosedUrl] = useState<string | null>(null);
  const ready = file && !stale ? file : null;

  if (ready && ready.url !== closedUrl) {
    return (
      <PrintFileViewer
        labels={labels}
        file={ready}
        summary={summary}
        isPending={isPending}
        onRegenerate={onGenerate}
        onBack={() => setClosedUrl(ready.url)}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <LayeredDialogContent
        className={cn(
          "border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0",
          options ? "sm:max-w-[460px]" : "sm:max-w-[520px]",
        )}
      >
        <DialogHeader className="border-border-default gap-1 border-b px-5 py-4">
          <DialogTitle className="text-ink-primary text-[1.05rem] font-semibold">
            {labels.title}
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-[0.8125rem] leading-relaxed break-words">
            {description}
          </DialogDescription>
        </DialogHeader>
        {options && (
          <div className="max-h-[min(64vh,620px)] space-y-5 overflow-y-auto px-5 py-5">
            {options}
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="border-border-default text-danger border-t px-5 py-2.5 text-[0.8125rem]"
          >
            {error}
          </p>
        )}
        <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 flex-col gap-3 rounded-b-[var(--r-xl)] border-t px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            aria-live="polite"
            className="text-ink-secondary min-w-0 text-[0.8125rem] tabular-nums"
          >
            {summary}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {labels.close}
            </Button>
            {ready ? (
              <Button type="button" size="sm" onClick={() => setClosedUrl(null)}>
                {G.reopen}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={!canGenerate || isPending}
                onClick={onGenerate}
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                {file ? labels.regenerate : labels.generate}
              </Button>
            )}
          </div>
        </DialogFooter>
      </LayeredDialogContent>
    </Dialog>
  );
}
