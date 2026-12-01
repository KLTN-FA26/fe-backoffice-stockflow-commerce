import { Button } from "@/components/ui/button";

import { assistantErrorMessage } from "../../selectors";

/**
 * Lỗi tải của một khối trợ lý nhúng trong màn có sẵn: câu báo theo mã (`assistantErrorMessage`) + "Thử lại". Chỉ dùng
 * cho lỗi không phải 403 — khối nhúng gặp 403 thì tự ẩn (kế hoạch v2 §3 "Phân quyền").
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
    <p role="alert" className="text-ink-primary text-[0.8125rem]">
      <span className="text-danger">{assistantErrorMessage(error)}</span>{" "}
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
        {retryLabel}
      </Button>
    </p>
  );
}
