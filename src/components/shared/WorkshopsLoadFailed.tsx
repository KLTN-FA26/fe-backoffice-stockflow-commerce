import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

/** Không đọc được danh sách xưởng ở nơi phải chọn xưởng: nói rõ và tải lại tại chỗ, không để ô chọn trống. */
export function WorkshopsLoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert tone="danger">
      {L.loadFailed}{" "}
      <Button type="button" variant="link" size="sm" onClick={onRetry}>
        {L.retry}
      </Button>
    </Alert>
  );
}
