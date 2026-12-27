import { cn } from "cn";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_FAMILY_LABELS } from "@/constants";

import type { SampleFamily } from "@/constants";
import type { ShownPicture } from "./useSamplePreview";

/** Bốn ô hình xem thử; sản phẩm không dùng hoặc không vừa thì nói vì sao. */
export function SamplePictures({
  families,
  pictureOf,
  isStale,
}: {
  families: readonly SampleFamily[];
  pictureOf: (family: SampleFamily) => ShownPicture | undefined;
  /** Đang vẽ lại: hình cũ mờ đi. */
  isStale: boolean;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {families.map((family) => {
        const picture = pictureOf(family);
        const label = SAMPLE_FAMILY_LABELS[family];
        return (
          <li key={family} className="min-w-0">
            <div
              className={cn(
                "flex aspect-[4/3] items-center justify-center overflow-hidden rounded-(--r-sm) p-1",
                picture?.url ? "bg-drawing-paper" : "bg-bg-subtle",
                isStale && "opacity-50",
              )}
            >
              {picture?.url && (
                // Ảnh nền thay cho thẻ ảnh: hình vừa vẽ trong trình duyệt, không có gì để tải hay tối ưu
                <div
                  role="img"
                  aria-label={S.previewOf(label)}
                  className="size-full bg-contain bg-center bg-no-repeat"
                  style={{ backgroundImage: `url(${picture.url})` }}
                />
              )}
              {picture?.reason && (
                <span className="text-ink-secondary px-2 text-center text-xs">
                  {S.previewReason[picture.reason]}
                </span>
              )}
            </div>
            <span className="text-ink-primary mt-1 block text-xs">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
