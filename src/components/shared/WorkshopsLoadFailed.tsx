import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

/**
 * Không đọc được dữ liệu xưởng (mặc định: danh sách xưởng ở nơi phải chọn xưởng): nói rõ và tải lại tại chỗ, không để ô
 * trống.
 */
export function WorkshopsLoadFailed({
  onRetry,
  message = L.loadFailed,
}: {
  onRetry: () => void;
  message?: string;
}) {
  return (
    <Alert tone="danger">
      {message}{" "}
      <Button type="button" variant="link" size="sm" onClick={onRetry}>
        {L.retry}
      </Button>
    </Alert>
  );
}
