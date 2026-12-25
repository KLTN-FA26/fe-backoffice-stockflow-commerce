"use client";

import { useState } from "react";
import { CheckCircle2, Circle, Info } from "lucide-react";

import { ORDER_SETTLEMENT_LABELS, SETTLEMENT_READINESS_LABELS } from "@/constants";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { DrawUpDialog } from "@/features/einvoice";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";
import type { CompletionCheck } from "@/lib/domain/order-completion";
import type { OrderSettlementSlotProps } from "@/features/order";

const L = ORDER_SETTLEMENT_LABELS.completion;
const R = SETTLEMENT_READINESS_LABELS;

type Readiness = NonNullable<OrderSettlementSlotProps["settlementReadiness"]>;

/** Hai chặn Kế toán gỡ được ngay bằng cách lập nháp: phần phí còn lại, và lô giao đã giao mà chưa có hoá đơn phát hành. */
const DRAW_UP_BLOCKERS: ReadonlySet<string> = new Set([
  "SHIPPING_FEE_UNINVOICED",
  "SHIPMENT_UNINVOICED",
]);

/** Ngày giờ VN từ instant của BE; chuỗi không parse được hiện nguyên văn (không làm hỏng bảng). */
const dayOf = (iso: string) => (Number.isNaN(Date.parse(iso)) ? iso : formatDate(iso));

function CheckRow({ met, children }: { met: boolean; children: ReactNode }) {
  return (
    <li data-met={met} className="flex gap-2">
      {met ? (
        <CheckCircle2 aria-label={R.met} className="text-dot-positive mt-0.5 size-3.5 shrink-0" />
      ) : (
        <Circle aria-label={R.unmet} className="text-ink-tertiary mt-0.5 size-3.5 shrink-0" />
      )}
      <span>{children}</span>
    </li>
  );
}

function InfoLine({ children }: { children: ReactNode }) {
  return (
    <p className="text-ink-secondary flex gap-1.5">
      <Info className="text-ink-tertiary mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

/** Ước tính dự phòng khi BE chưa trả khối điều kiện — ghi rõ là ước tính. */
export function EstimatedCompletionPanel({ checks }: { checks: readonly CompletionCheck[] }) {
  return (
    <DetailPanel title={L.title} description={R.estimateNote}>
      <ul className="space-y-1.5 text-[0.8125rem]">
        {checks.map((check) => (
          <CheckRow key={check.key} met={check.met}>
            {check.label}
            {check.detail ? <span className="text-ink-tertiary">: {check.detail}</span> : null}
          </CheckRow>
        ))}
      </ul>
    </DetailPanel>
  );
}

/** Chi tiết của một điều kiện chặn — chỉ từ dữ kiện BE gửi kèm, không tự tính. */
function blockerDetail(code: string, readiness: Readiness): string | undefined {
  if (code === "RETURN_WINDOW_OPEN" && readiness.returnWindowEndsAt) {
    return R.detail.windowEndsAt(dayOf(readiness.returnWindowEndsAt), readiness.returnWindowDays);
  }
  if (code === "SHIPMENT_UNINVOICED" && readiness.uninvoicedShipmentIds.length > 0) {
    return R.detail.uninvoiced(readiness.uninvoicedShipmentIds.length);
  }
  if (code === "COMPLETION_HELD") return R.detail.held;
  return undefined;
}

/** Hệ thống làm gì khi đủ điều kiện; nhánh NONE (đơn đã hoàn tất) không có câu nào. */
function headingOf(readiness: Readiness, status: string): string | undefined {
  // BE-45 (settlement 9e98660b): REFUND_CLOSE còn là nhánh đóng của đơn RETURNED / PARTIALLY_FULFILLED mà bên vận chuyển chở hàng
  // về hoặc làm thất lạc — đơn đó đóng khi không còn gì phải hoàn, không phải "sau hoàn tiền"
  if (
    readiness.branch === "REFUND_CLOSE" &&
    (status === "Returned" || status === "Partially Fulfilled")
  )
    return R.headingCarrierEnded;
  return readiness.branch === "COMPLETION" || readiness.branch === "REFUND_CLOSE"
    ? R.heading[readiness.branch]
    : undefined;
}

/**
 * Khối điều kiện của BE (WF-05 BO-02, F-1): đúng các điều kiện BE còn chặn, các mốc BE tính, và dòng thông tin Q-16
 * (điều chỉnh trả hàng chưa phát hành không chặn đóng). BO không tính thêm, không bớt.
 */
export function OrderCompletionPanel({
  readiness,
  status,
  orderId,
}: {
  readiness: Readiness;
  status: string;
  orderId: string;
}) {
  // Audit r3 LM-2 / BE-62: phần phí còn lại chưa có hoá đơn → Kế toán lập ngay tại đây (BE tự đo lại phần còn thiếu; câu trả
  // lời có thể là hoá đơn mới, hay bản giảm của hoá đơn phần phí đã phát hành — mở đúng hoá đơn BE trả)
  const canDrawUp = useCan(EINVOICE_PERMISSIONS.create);
  const [drawingFor, setDrawingFor] = useState<string | null>(null);
  // Nhánh NONE (đơn đã hoàn tất, BE `SettlementReadiness` waitsAs COMPLETED) vẫn có thể còn điều kiện chặn đóng
  // (OWING / OPEN_RETURN / COMPLETION_HELD — audit r2 M-4 / money L-2): hiện chúng, và không hứa ngày tự đóng khi còn chặn
  const waiting = readiness.branch !== "NONE" || readiness.blockers.length > 0;
  const blockedAtRest = readiness.branch === "NONE" && readiness.blockers.length > 0;
  const closesAt = blockedAtRest ? null : readiness.closesAt;
  // An order with more deliveries to come, or closed already, waits for nothing the BE names: no empty frame
  if (
    !waiting &&
    !readiness.completesAt &&
    !closesAt &&
    !readiness.returnAdjustmentUnissued &&
    !readiness.deliveryReductionUnissued
  )
    return null;
  return (
    <DetailPanel title={L.title} description={headingOf(readiness, status)}>
      <div className="space-y-1.5 text-[0.8125rem]">
        {waiting && (
          <ul className="space-y-1.5">
            {readiness.blockers.length === 0 ? (
              <CheckRow met>{R.none}</CheckRow>
            ) : (
              readiness.blockers.map((blocker) => {
                const detail = blockerDetail(blocker.code, readiness);
                return (
                  <CheckRow key={blocker.code} met={false}>
                    {blocker.known ? R.blockers[blocker.code] : R.unknownBlocker(blocker.code)}
                    {detail ? <span className="text-ink-tertiary">: {detail}</span> : null}
                    {DRAW_UP_BLOCKERS.has(blocker.code) && canDrawUp && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        className="ml-2"
                        onClick={() => setDrawingFor(orderId)}
                      >
                        {blocker.code === "SHIPPING_FEE_UNINVOICED"
                          ? R.drawUpFeeRest
                          : R.drawUpShipment}
                      </Button>
                    )}
                  </CheckRow>
                );
              })
            )}
          </ul>
        )}
        {readiness.completesAt && (
          <p className="text-ink-secondary">{R.completesAt(dayOf(readiness.completesAt))}</p>
        )}
        {closesAt && <p className="text-ink-secondary">{R.closesAt(dayOf(closesAt))}</p>}
        {readiness.returnAdjustmentUnissued && <InfoLine>{R.returnAdjustmentUnissued}</InfoLine>}
        {readiness.deliveryReductionUnissued && <InfoLine>{R.deliveryReductionUnissued}</InfoLine>}
      </div>
      <DrawUpDialog orderId={drawingFor} onClose={() => setDrawingFor(null)} />
    </DetailPanel>
  );
}
