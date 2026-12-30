"use client";

import { FileText, ImageOff } from "lucide-react";
import { useState } from "react";

import { FILE_PREVIEW_LABELS as L } from "@/constants/labels-file-preview";

import { safeHttpUrl } from "@/lib/api/signed-url";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

const FRAME =
  "border-border-default bg-bg-subtle flex items-center justify-center overflow-hidden rounded-[var(--r-sm)] border";
// `row`: ảnh nhỏ nằm trong một dòng bảng (cột ảnh) — không làm dòng cao quá
// `stage` / `fill`: cạnh bản 2D / 3D của thiết kế — cùng chiều cao khung 3D, hoặc hết chỗ còn lại của hộp xem lớn
const SIZE = {
  full: "h-72 w-full",
  stage: "h-112 w-full",
  fill: "min-h-96 w-full flex-1",
  thumb: "size-32 shrink-0",
  row: "size-20 shrink-0",
} as const;

/**
 * Xem trước file qua link ký ngắn hạn của BE (không qua next/image — domain đổi theo kho lưu trữ).
 * Ảnh → `<img>`; PDF → trình xem PDF của trình duyệt (chỉ khổ `full`); định dạng khác → báo tải về.
 * Link hết hạn / tải lỗi → nút lấy link mới (`onRefresh` gọi lại API cấp link).
 */
export function SignedFilePreview({
  url,
  contentType,
  alt,
  size = "full",
  onRefresh,
  onOpen,
}: {
  url: string;
  contentType: string;
  alt: string;
  size?: keyof typeof SIZE;
  onRefresh: () => void;
  onOpen?: () => void;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const safe = safeHttpUrl(url);
  const frame = cn(FRAME, SIZE[size]);
  const message = (text: string, retry: boolean) => (
    <div className={`${frame} text-ink-tertiary flex-col gap-1.5 p-3 text-center text-xs`}>
      <ImageOff className="size-5" aria-hidden />
      {text}
      {retry && (
        <Button
          type="button"
          variant="link"
          size="xs"
          className="h-auto p-0"
          onClick={() => {
            setBrokenUrl(null);
            onRefresh();
          }}
        >
          {L.refresh}
        </Button>
      )}
    </div>
  );

  if (!safe) return message(L.invalid, false);
  if (brokenUrl === safe) return message(L.failed, true);
  if (contentType.startsWith("video/"))
    return (
      <div className={frame}>
        <video
          src={safe}
          aria-label={alt}
          controls
          playsInline
          preload="metadata"
          className="size-full object-contain"
          onError={() => setBrokenUrl(safe)}
        />
      </div>
    );
  if (contentType.startsWith("image/")) {
    const picture = (
      // Signed storage domains vary; these URLs bypass the Next image optimizer.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={safe}
        alt={alt}
        className="size-full object-contain"
        onError={() => setBrokenUrl(safe)}
      />
    );
    return onOpen ? (
      <Button
        type="button"
        variant="ghost"
        className={cn(frame, "p-0")}
        aria-label={alt}
        onClick={onOpen}
      >
        {picture}
      </Button>
    ) : (
      <div className={frame}>{picture}</div>
    );
  }
  if (contentType === "application/pdf" && size === "full")
    return (
      <object data={safe} type="application/pdf" aria-label={alt} className={frame}>
        <div className="text-ink-tertiary flex flex-col items-center gap-1.5 p-3 text-center text-xs">
          <FileText className="size-5" aria-hidden />
          {L.pdfFallback}
        </div>
      </object>
    );
  return (
    <div className={`${frame} text-ink-tertiary flex-col gap-1.5 p-3 text-center text-xs`}>
      <FileText className="size-5" aria-hidden />
      {contentType === "application/pdf" ? L.pdf : contentType}
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-text hover:underline"
      >
        {L.open}
      </a>
    </div>
  );
}
