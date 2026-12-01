"use client";

import { LOAD_PLAN_RIDE_LABELS } from "@/constants";

import { Alert } from "@/components/shared/Alert";

/**
 * D58 §2.H: lô đang chọn mà không lô đi cùng nào được chọn — xác nhận kế hoạch sẽ bị BE từ chối
 * (409 DELIVERY_FAILURE_REDELIVERY_NOT_TOGETHER). Cũng là chỗ nói ra lô đi cùng không được tự thêm vì khác khách / địa chỉ
 * khi tắt ghép đơn (VC-13).
 */
export function MissingCompanionsAlert({
  missing,
}: {
  missing: readonly { code: string; companions: readonly string[] }[];
}) {
  if (missing.length === 0) return null;
  return (
    <Alert tone="warning" title={LOAD_PLAN_RIDE_LABELS.missingTitle}>
      <ul className="space-y-0.5">
        {missing.map((item) => (
          <li key={item.code}>
            {LOAD_PLAN_RIDE_LABELS.missing(item.code, item.companions.join(", "))}
          </li>
        ))}
      </ul>
    </Alert>
  );
}
