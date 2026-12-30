import { Download, Eye } from "lucide-react";

import { formatDateTime } from "@/lib/format/date";

import { fileSizeLabel } from "@/features/design-review/selectors";

import { Button } from "@/components/ui/button";

/** Một file của bản thiết kế: loại, tên, dung lượng, lúc lưu, "Xem" (khi trình duyệt mở được) và "Tải về". */
export function DesignFileRow({
  kind,
  name,
  sizeBytes,
  storedAt,
  onView,
  onDownload,
}: {
  kind: string;
  name: string;
  sizeBytes: number;
  storedAt: string;
  onView?: () => void;
  onDownload: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[0.8125rem]">
      <span className="text-ink-tertiary w-36 shrink-0 text-xs font-medium">{kind}</span>
      <span className="text-ink-primary min-w-32 flex-1 truncate" title={name}>
        {name}
      </span>
      <span className="text-ink-tertiary text-xs tabular-nums">
        {fileSizeLabel(sizeBytes)} · {formatDateTime(storedAt)}
      </span>
      {onView && (
        <Button type="button" size="xs" variant="outline" onClick={onView}>
          <Eye className="size-3.5" /> Xem
        </Button>
      )}
      <Button type="button" size="xs" variant="outline" onClick={onDownload}>
        <Download className="size-3.5" /> Tải về
      </Button>
    </li>
  );
}
