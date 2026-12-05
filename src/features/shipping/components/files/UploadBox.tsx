"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { cn } from "cn";

import { SHIPPING_FILE_LABELS, SHIPPING_FILE_RULES } from "@/constants/shipping-files";
import { Button } from "@/components/ui/button";

import { isImageContentType } from "../../attached-files";
import { useObjectUrl } from "../../useObjectUrl";
import { ImageThumb } from "./ImageThumb";

import type { DragEvent } from "react";
import type { ShippingFileKind } from "@/constants/shipping-files";

/**
 * Hộp chọn file: nút thật (bàn phím được) + kéo thả. Khoá khi đang tải để không bắt đầu lần hai trước khi lần một xong.
 * `showPreview`: file ảnh vừa chọn hiện ô xem trước (link `blob:` ở máy, thu hồi khi bỏ / đổi / đóng) tới khi tải xong; nơi
 * tự vẽ danh sách file đã chọn (ô bằng chứng giao hàng) tắt đi.
 */
export function UploadBox({
  kind,
  busy,
  onFile,
  showPreview = true,
}: {
  kind: ShippingFileKind;
  busy: boolean;
  onFile: (file: File) => void;
  showPreview?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const [picked, setPicked] = useState<File | null>(null);
  const previewUrl = useObjectUrl(picked);
  const wasBusy = useRef(false);
  useEffect(() => {
    // Tải xong (đã vào danh sách, có ô ảnh riêng) → bỏ ô xem trước
    if (wasBusy.current && !busy) setPicked(null);
    wasBusy.current = busy;
  }, [busy]);
  const pick = (file: File) => {
    setPicked(showPreview && isImageContentType(file.type) ? file : null);
    onFile(file);
  };
  const inputId = useId();
  const hintId = useId();
  const L = SHIPPING_FILE_LABELS[kind];
  const C = SHIPPING_FILE_LABELS.common;

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy) pick(file);
  };

  return (
    <div
      onDragOver={(event) => {
        if (!Array.from(event.dataTransfer.types).includes("Files")) return;
        // Nhận cả khi bận: file không được nuốt thì trình duyệt mở nó và rời màn
        event.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "border-border-strong focus-within:ring-brand/30 focus-within:border-brand relative flex flex-col items-center justify-center gap-1 rounded-[var(--card-radius)] border border-dashed p-[var(--card-pad)] text-center focus-within:ring-[3px]",
        dragging ? "bg-bg-muted border-brand" : "bg-bg-surface",
        busy && "opacity-60",
      )}
    >
      <input
        id={inputId}
        type="file"
        accept={SHIPPING_FILE_RULES[kind].accept}
        disabled={busy}
        aria-describedby={hintId}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // chọn lại đúng file đó vẫn nhận
          if (file) pick(file);
        }}
      />
      <Upload aria-hidden className="text-ink-secondary size-5" />
      <label
        htmlFor={inputId}
        className="text-ink-primary cursor-pointer text-sm font-medium after:absolute after:inset-0"
      >
        {L.upload}
      </label>
      <p id={hintId} className="text-ink-tertiary text-xs">
        {C.chooseHint} · {L.typeHint}
      </p>
      {picked && previewUrl && (
        <div className="relative z-10 mt-1 flex items-center gap-2">
          <ImageThumb src={previewUrl} />
          <span className="text-ink-secondary max-w-60 truncate text-xs">
            {C.preview.picked(picked.name)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={C.preview.remove}
            onClick={() => setPicked(null)}
          >
            <X className="size-3.5" aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
