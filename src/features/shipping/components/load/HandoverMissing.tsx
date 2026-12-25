"use client";

import Link from "next/link";

import { ADMIN_ROUTES, LOAD_STATUS, UI_LABELS } from "@/constants";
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

/** Dòng "Thiếu …" bấm được: mở đúng hộp thoại sửa thiếu sót (đổi xe / tài xế). */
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
 * 04/12/2026 §6.2; BR-23): `Đã in <lúc> · <người>` khi bộ còn khớp chuyến; các dòng `Chưa phân xe & tài xế` / `Tài xế không
 * còn hợp lệ — đổi tài xế` (bấm mở "Đổi xe / tài xế" khi chuyến đã phân; LOADING cũ chỉ là chữ) / `Còn k thùng cần in lại
 * nhãn` / `Chưa in bộ chứng từ` / `Chuyến đã đổi — in lại`; từng đơn
 * chưa được phép đi kèm ai xử lý và liên kết tới đợt thu / lịch giao. Hết chặn thì dòng biến mất.
 */
export function HandoverMissing({
  load,
  onOpen,
  printIsPrimary = false,
}: {
  load: Load;
  /** Nút chính ngay trên đã là "In bộ chứng từ" — khỏi nhắc lại "Chưa in bộ chứng từ". */
  printIsPrimary?: boolean;
  /** `undefined` khi người xem không sửa được (dòng chỉ là chữ). */
  onOpen?: (dialog: LoadDialogKind) => void;
}) {
  // Chuyến đã phân xe: dòng thiếu xe / tài xế mở "Đổi xe / tài xế"; chuyến LOADING cũ không đổi được trên màn này
  const reassign =
    onOpen && load.status === LOAD_STATUS.ASSIGNED ? () => onOpen("reassign") : undefined;
  const blockers = handoverBlockers(load).filter(
    (blocker) => !(printIsPrimary && blocker.kind === "documents"),
  );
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
                case "notAssigned":
                  return (
                    <FixLine key="notAssigned" text={P.missing.notAssigned} onClick={reassign} />
                  );
                case "driverNotEligible":
                  return (
                    <FixLine
                      key="driverNotEligible"
                      text={P.missing.driverNotEligible}
                      onClick={reassign}
                    />
                  );
                case "reprint": {
                  const text =
                    blocker.count > 0 ? P.missing.reprint(blocker.count) : P.missing.reprintUnknown;
                  return (
                    <li key="reprint">
                      {reprintTask ? (
                        <Link
                          href={reprintHref(reprintTask)}
                          className="text-accent-text font-medium hover:underline"
                        >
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
                        className="text-accent-text font-medium hover:underline"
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
