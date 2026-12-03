"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { handoverBlockers } from "@/features/shipping/handover-gate";
import { handoverBlockReasons, handoverReasonCodes } from "@/features/shipping/handover-blocks";
import { reprintHref } from "@/features/shipping/handover-pack";
import { isPackCurrent } from "@/features/shipping/handover-pack";
import { Button } from "@/components/ui/button";

import { HandoverReasonLink } from "../handover/HandoverReasonLink";

import type { Load } from "@/features/shipping/types";
import type { LoadDialogKind } from "./LoadDialogs";

const L = UI_LABELS.shipping.load;
const D = L.disabledReason;
const P = UI_LABELS.shipping.pack;

/** Dòng "Thiếu …" bấm được: mở đúng hộp thoại sửa thiếu sót (tài xế, đặt xe sửa biển số, mã vận đơn). */
function FixLine({ text, onClick }: { text: string; onClick?: () => void }) {
  if (!onClick) return <li>{text}</li>;
  return (
    <li>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0 text-xs"
        onClick={onClick}
      >
        {text}
      </Button>
    </li>
  );
}

/**
 * Trạng thái bộ chứng từ + lý do chưa bàn giao được, nói ngay dưới nút (R7; docs 09 BR-18 — tất cả hoặc không; SPEC
 * 04/12/2026 §6.2): `Đã in <lúc> · <người>` khi bộ còn khớp chuyến; các dòng `Thiếu tên tài xế` / `Thiếu biển số` / `Thiếu mã
 * vận đơn` (bấm mở hộp thoại sửa) / `Còn k thùng cần in lại nhãn` / `Chưa in bộ chứng từ` / `Chuyến đã đổi — in lại`; từng đơn
 * chưa được phép đi kèm ai xử lý và liên kết tới đợt thu / lịch giao. Hết chặn thì dòng biến mất.
 */
export function HandoverMissing({
  load,
  onOpen,
}: {
  load: Load;
  /** `undefined` khi người xem không sửa được (dòng chỉ là chữ). */
  onOpen?: (dialog: LoadDialogKind) => void;
}) {
  const blockers = handoverBlockers(load);
  const pack = load.documentPack;
  const reprintTask = load.shipments.find(
    (shipment) => shipment.taskId && shipment.packages.some((parcel) => parcel.needsReprint),
  )?.taskId;
  if (blockers.length === 0 && !(pack && isPackCurrent(load))) return null;
  return (
    <div className="text-ink-secondary max-w-xl text-left text-xs" aria-live="polite">
      {pack && isPackCurrent(load) && (
        <p className="text-ink-primary">
          {pack.printedByName
            ? P.printed(formatDateTime(pack.printedAt), pack.printedByName)
            : P.printedNoName(formatDateTime(pack.printedAt))}
        </p>
      )}
      {blockers.length > 0 && (
        <>
          <p className="text-ink-primary font-medium">{L.handoverMissing.title}</p>
          <ul className="mt-0.5 space-y-0.5">
            {blockers.map((blocker) => {
              switch (blocker.kind) {
                case "empty":
                  return <li key="empty">{D.empty}</li>;
                case "driver":
                  return (
                    <FixLine
                      key="driver"
                      text={P.missing.driver}
                      onClick={onOpen && (() => onOpen("driver"))}
                    />
                  );
                case "plate":
                  // Biển số nhập ở hộp thoại đặt xe ("Sửa thông tin đặt xe")
                  return (
                    <FixLine
                      key="plate"
                      text={P.missing.plate}
                      onClick={onOpen && (() => onOpen("book"))}
                    />
                  );
                case "waybill":
                  return (
                    <FixLine
                      key="waybill"
                      text={P.missing.waybill}
                      onClick={onOpen && (() => onOpen("waybill"))}
                    />
                  );
                case "reprint": {
                  const text =
                    blocker.count > 0 ? P.missing.reprint(blocker.count) : P.missing.reprintUnknown;
                  return (
                    <li key="reprint">
                      {reprintTask ? (
                        <Link href={reprintHref(reprintTask)} className="underline">
                          {text}
                        </Link>
                      ) : (
                        text
                      )}
                    </li>
                  );
                }
                case "documents":
                  return <li key="documents">{P.blockers.documents}</li>;
                case "documentsOutdated":
                  return <li key="outdated">{P.blockers.documentsOutdated}</li>;
                case "order":
                  return (
                    <li key={blocker.order.orderId}>
                      <Link
                        href={ADMIN_ROUTES.orders.detail(blocker.order.orderId)}
                        className="font-medium underline"
                      >
                        {blocker.order.orderNumber}
                      </Link>
                      : {handoverBlockReasons(blocker.order).join(" ")}
                      {handoverReasonCodes(blocker.order).map((reasonCode) => (
                        <HandoverReasonLink
                          key={reasonCode}
                          orderId={blocker.order.orderId}
                          load={{ loadId: load.loadId, code: load.code }}
                          reasonCode={reasonCode}
                        />
                      ))}
                    </li>
                  );
              }
            })}
          </ul>
        </>
      )}
    </div>
  );
}
