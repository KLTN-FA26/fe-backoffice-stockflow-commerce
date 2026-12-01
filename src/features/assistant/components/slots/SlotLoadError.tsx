import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { assistantErrorMessage } from "../../selectors";

/**
 * Lỗi tải của một khối trợ lý nhúng trong màn có sẵn: `Notice` danger (như lỗi nội dòng của các màn khác) với câu báo
 * theo mã (`assistantErrorMessage`) + "Thử lại". Chỉ dùng cho lỗi không phải 403 — khối nhúng gặp 403 thì tự ẩn (kế
 * hoạch v2 §3 "Phân quyền"). Không dùng `LoadErrorState`: nó vẽ `EmptyState` cỡ trang, quá to cho một khối phụ.
 */
export function SlotLoadError({
  error,
  retryLabel,
  onRetry,
}: {
  error: unknown;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <Notice tone="danger" live>
      <span>{assistantErrorMessage(error)}</span>{" "}
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
        {retryLabel}
      </Button>
    </Notice>
  );
}
