import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

/** Tải quyền lỗi: báo và cho thử lại — không bao giờ đứng ở khung chờ mãi hay hiện số 0 giả. */
export function PermissionsError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mb-4" role="alert">
      <Alert tone="warning">
        {DASHBOARD_LABELS.permissionsError}{" "}
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
          {DASHBOARD_LABELS.retry}
        </Button>
      </Alert>
    </div>
  );
}
