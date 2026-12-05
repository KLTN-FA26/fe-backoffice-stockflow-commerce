"use client";

import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useEffect, useState } from "react";

import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useAttachedFileLink } from "../../attached-files-hooks";

import type { AttachedFilesTarget } from "../../attached-files";
import type { AttachedFile } from "../../attached-files-schemas";

/**
 * Xem ảnh lớn ngay trên trang: trước / sau trong các ảnh của thẻ, phím ←/→ và Esc, nút Tải xuống. `images` là các file ảnh
 * của thẻ; `currentId` null thì đóng. Link ảnh lấy từ cache chung với ô nhỏ.
 */
export function AttachedImageViewer({
  target,
  ownerId,
  images,
  currentId,
  onChange,
  onDownload,
  downloadFailed = false,
}: {
  target: AttachedFilesTarget;
  ownerId: string;
  images: readonly AttachedFile[];
  currentId: string | null;
  onChange: (fileId: string | null) => void;
  onDownload: (file: AttachedFile) => void;
  /** Lần tải xuống vừa rồi lỗi: hiện câu báo ngay trong hộp (thẻ phía sau bị lớp phủ che). */
  downloadFailed?: boolean;
}) {
  const C = SHIPPING_FILE_LABELS.common;
  const index = images.findIndex((image) => image.fileId === currentId);
  const current = index >= 0 ? images[index] : null;
  const [failedId, setFailedId] = useState<string | null>(null);
  const link = useAttachedFileLink(target, ownerId, current?.fileId ?? "", !!current);

  const go = (offset: number) => {
    const next = images[index + offset];
    if (next) onChange(next.fileId);
  };
  // Nghe ở document: bấm Trước / Sau xong nút bị khoá thì tiêu điểm rơi ra ngoài hộp, phím vẫn phải chạy
  useEffect(() => {
    if (!current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const offset = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!offset) return;
      event.preventDefault();
      const next = images[index + offset];
      if (next) onChange(next.fileId);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [current, images, index, onChange]);
  const src = link.data?.url;
  const broken = link.isError || (!!current && failedId === current.fileId);

  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && onChange(null)}>
      <DialogContent className="sm:max-w-4xl">
        {current && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-8 break-all">{current.fileName}</DialogTitle>
              <DialogDescription>{C.viewer.counter(index + 1, images.length)}</DialogDescription>
            </DialogHeader>
            <div className="bg-bg-subtle flex min-h-48 items-center justify-center overflow-hidden rounded-[var(--r-sm)]">
              {src && !broken ? (
                // eslint-disable-next-line @next/next/no-img-element -- link kho ngắn hạn, không qua tối ưu ảnh của Next
                <img
                  key={current.fileId}
                  src={src}
                  alt={current.fileName}
                  className="max-h-[70vh] max-w-full object-contain"
                  onError={() => setFailedId(current.fileId)}
                />
              ) : (
                broken && <p className="text-ink-tertiary p-6 text-sm">{C.viewer.unavailable}</p>
              )}
            </div>
            {downloadFailed && (
              <Alert tone="danger">
                <span role="alert">{C.error.openFailed}</span>
              </Alert>
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index <= 0}
                  onClick={() => go(-1)}
                >
                  <ChevronLeft className="size-4" aria-hidden /> {C.viewer.prev}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index >= images.length - 1}
                  onClick={() => go(1)}
                >
                  {C.viewer.next} <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
              <Button type="button" size="sm" onClick={() => onDownload(current)}>
                <Download className="size-4" aria-hidden /> {C.download}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
