"use client";

import { cartonCheckHoldReasonLabel, CARTON_CHECK_LIMITS, UI_LABELS } from "@/constants";
import { ScanInput } from "@/components/backoffice/ScanInput";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { Section } from "../primitives";
import { useCartonPairScan } from "./useCartonPairScan";

import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const S = UI_LABELS.cartonCheck.pair;

/**
 * Hai ô quét xếp chồng cho kiểm thùng một bước (SPEC 02/12 §1.1, mục 6), theo mẫu `PickLineConfirmCard` của màn lấy hàng
 * (ô 2 khoá tới khi ô 1 đạt, nút quét lại ô 1): ô trên "Quét mã LPN", ô dưới "Quét mã nhãn vận chuyển". Đạt → hai ô xoá
 * trắng, con trỏ về ô trên; không có nút xác nhận. Đơn treo: câu "Đơn đang tạm giữ (…). Chờ Sale gỡ rồi in nhãn." và
 * ô dưới khoá (SPEC §1.4). Chỉ hiện khi người dùng thao tác được (`canWork`).
 */
export function CartonPairScanCard({
  session,
  access,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
}) {
  const flow = useCartonPairScan(session, access.held);
  const hint = !flow.lpn
    ? S.labelHintWaiting
    : flow.hasCarton && !flow.cartonHasLabel
      ? S.labelHintNoLabel
      : S.labelHint;
  return (
    <Section title={S.title}>
      <div className="space-y-4">
        {access.held && session.holdReason && (
          <Alert tone="warning">
            {S.heldLocked(cartonCheckHoldReasonLabel(session.holdReason))}
          </Alert>
        )}
        <ScanInput
          id="carton-lpn-scan"
          label={S.lpnLabel}
          placeholder={S.lpnPlaceholder}
          hint={S.lpnHint}
          maxLength={CARTON_CHECK_LIMITS.lpnMax}
          disabled={!!flow.lpn}
          submitLabel={flow.lpn ? undefined : S.lpnConfirm}
          onScan={flow.onScanLpn}
          feedback={flow.lpnFeedback}
        />
        {flow.lpn && (
          <Button
            type="button"
            variant="outline"
            onClick={flow.rescan}
            className="border-border-default h-auto min-h-11 w-full rounded-[var(--r-sm)] px-4 py-2 text-sm break-all whitespace-normal"
          >
            {S.rescanLpn} ({flow.lpn})
          </Button>
        )}
        <ScanInput
          id="carton-label-scan"
          label={S.labelLabel}
          placeholder={S.labelPlaceholder}
          hint={hint}
          maxLength={CARTON_CHECK_LIMITS.labelCodeMax}
          disabled={flow.labelLocked}
          submitLabel={flow.labelLocked ? undefined : S.labelConfirm}
          pending={flow.pending}
          onScan={(code) => void flow.onScanLabel(code)}
          feedback={flow.labelFeedback}
        />
      </div>
    </Section>
  );
}
