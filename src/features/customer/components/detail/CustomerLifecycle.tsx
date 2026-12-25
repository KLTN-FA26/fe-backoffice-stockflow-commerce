import { CUSTOMER_STATUS_BY_API } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { LifecycleSteps } from "@/components/shared/ObjectPage";

import type { Customer } from "@/features/customer/types";

/** Nhãn trạng thái nguyên văn từ `status-map` (không gõ tay lại). */
const label = (status: Customer["status"]) =>
  STATUS_LABEL_VI[CUSTOMER_STATUS_BY_API[status]] ?? CUSTOMER_STATUS_BY_API[status];

/**
 * Vòng đời khách (lifecycle.ts): chờ kích hoạt → hoạt động; tạm khoá / đã đóng là nhánh rẽ, nối thêm làm bước cuối. Khách
 * đang hoạt động thì không vẽ: hai bước đã xong không nói gì hơn chấm trạng thái cạnh tên.
 */
export function CustomerLifecycle({ status }: { status: Customer["status"] }) {
  if (status === "ACTIVE") return null;
  const usual = [label("PENDING_ACTIVATION"), label("ACTIVE")];
  const pending = status === "PENDING_ACTIVATION";
  return (
    <div className="mb-5">
      <LifecycleSteps
        label={CUSTOMER_DETAIL_LABELS.header.lifecycle}
        steps={pending ? usual : [...usual, label(status)]}
        current={pending ? 0 : usual.length}
      />
    </div>
  );
}
