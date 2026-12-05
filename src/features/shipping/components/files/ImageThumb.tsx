"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { cn } from "cn";

/**
 * Ô ảnh nhỏ cỡ cố định (cover, tải lười). Chưa có `src` hoặc ảnh lỗi → biểu tượng file, không báo gì.
 */
export function ImageThumb({
  src,
  className,
}: {
  src: string | null | undefined;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;
  return (
    <span
      className={cn(
        "bg-bg-subtle border-border-default inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[var(--r-sm)] border",
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- link kho ngắn hạn / blob, không qua tối ưu ảnh của Next
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <FileText aria-hidden className="text-ink-tertiary size-4" />
      )}
    </span>
  );
}
