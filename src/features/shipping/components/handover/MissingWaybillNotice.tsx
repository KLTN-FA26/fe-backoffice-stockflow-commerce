"use client";

import { UI_LABELS } from "@/constants";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

const M = UI_LABELS.shipping.waybill.missingWaybill;

/**
 * Chuyến chưa có mã vận đơn nên chưa ký được (docs 09 BR-23; BE 409 LOAD_WAYBILL_MISSING). Có quyền nhập mã vận đơn thì
 * mời nhập ngay (mở hộp thoại nhập mã).
 */
export function MissingWaybillNotice({
  onEnter,
}: {
  /** `undefined` = người dùng không nhập mã vận đơn được (thiếu quyền). */
  onEnter?: () => void;
}) {
  return (
    <Alert tone="warning" title={M.title}>
      <p>{M.description}</p>
      {onEnter && (
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onEnter}>
          {M.enter}
        </Button>
      )}
    </Alert>
  );
}
