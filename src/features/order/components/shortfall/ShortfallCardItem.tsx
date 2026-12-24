import Link from "next/link";

import {
  ADMIN_ROUTES,
  PRODUCTION_ORDER_PERMISSIONS,
  SHORTFALL_LABELS,
  SHORTFALL_STATUS_TONE,
} from "@/constants";
import { MAKE_UP_DRAW_UP_LABELS } from "@/constants/labels-workshop";
import { formatDate, formatDateTime } from "@/lib/format/date";

import { StatusDot } from "@/components/shared/StatusDot";

import {
  allowedShortfallActions,
  choiceSourceLabel,
  chosenLabel,
  makeUpPending,
  makeUpProgressText,
} from "../../shortfall-card-lifecycle";

import { ShortfallCardBody } from "./ShortfallCardBody";
import { ShortfallExecuteAction } from "./ShortfallExecuteAction";

import type { PermissionCode } from "@/lib/auth";
import type { ShortfallCard } from "../../shortfall-card-schemas";

const L = SHORTFALL_LABELS;
const META = "text-ink-tertiary text-xs tabular-nums";

/** Đầu thẻ: tiêu đề "Giao thiếu N thùng", đợt, shipment, chuyến, ngày giao (bước 69). */
function ShortfallMeta({ card }: { card: ShortfallCard }) {
  const parts = [
    card.code,
    card.deliveryBatchSeq !== null ? L.meta.batch(card.deliveryBatchSeq) : null,
    card.shipmentCode ? L.meta.shipment(card.shipmentCode) : null,
    card.tripCode ? L.meta.trip(card.tripCode) : null,
    card.deliveredOn ? L.meta.deliveredOn(formatDate(card.deliveredOn)) : null,
  ].filter(Boolean);
  return <span className={META}>{parts.join(" · ")}</span>;
}

/**
 * Một thẻ "Giao thiếu N thùng" trên trang đơn (docs 17 §4.16, §5.8; GT-43): đầu thẻ + trạng thái + nút "Chọn hướng xử lý"
 * (thẻ SENT) / "Thực hiện" (thẻ ANSWERED) theo `allowedShortfallActions`; thân thẻ; hướng đã có (ai / nguồn / lúc), hạn
 * Sale chốt, kết quả thực hiện. Không có "Huỷ bớt" — đã thực hiện là cuối cùng.
 */
export function ShortfallCardItem({
  card,
  stillDelivers,
  can,
}: {
  card: ShortfallCard;
  /** Đơn còn hàng phải giao (`orderStillDelivers`); không thì giao bù đang chờ đã huỷ. */
  stillDelivers: boolean;
  can: (code: PermissionCode) => boolean;
}) {
  const actions = allowedShortfallActions(card, can);
  const choice = chosenLabel(card);
  const pending = card.status === "SENT" || card.status === "ANSWERED";
  // P7c: giao bù chờ kho xuất kho / đã xuất kho chờ bàn giao
  const awaitsMakeUp = stillDelivers && makeUpPending(card);
  const progress = awaitsMakeUp
    ? makeUpProgressText(card, card.makeUpReleasedAt ? formatDateTime(card.makeUpReleasedAt) : null)
    : null;
  // Kho nhiều xưởng: hệ thống không tự lập đơn cho phần giao bù, Điều phối lập (17 §4.16). Đã xuất kho thì thôi.
  // UI-only — Backend phải re-check.
  const canDrawUpMakeUp =
    awaitsMakeUp && !card.makeUpReleasedAt && can(PRODUCTION_ORDER_PERMISSIONS.create);
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-primary text-[0.8125rem] font-semibold">
          {L.title(card.missingCartons)}
        </span>
        <ShortfallMeta card={card} />
        <StatusDot
          domain="order"
          status={SHORTFALL_STATUS_TONE[card.status]}
          label={L.statuses[card.status]}
        />
        <div className="ml-auto flex gap-2">
          {(actions.includes("choose") || (actions.includes("execute") && choice)) && (
            <ShortfallExecuteAction card={card} choiceLabel={choice} />
          )}
        </div>
      </div>
      <ShortfallCardBody card={card} />
      {choice ? (
        <p className="text-ink-primary text-xs">
          {L.chosen(
            choice,
            choiceSourceLabel(card.choiceSource),
            card.chosenByName,
            card.chosenAt ? formatDateTime(card.chosenAt) : null,
          )}
        </p>
      ) : (
        card.status === "SENT" && <p className="text-ink-secondary text-xs">{L.awaitingSales}</p>
      )}
      {pending && card.chooseDueOn && (
        <p className={META}>{L.meta.dueOn(formatDate(card.chooseDueOn))}</p>
      )}
      {card.executedAt && (
        <p className={META}>
          {L.executed(card.executedByName, formatDateTime(card.executedAt))}
          {card.makeUpShipmentCode && ` · ${L.makeUpShipment(card.makeUpShipmentCode)}`}
        </p>
      )}
      {card.makeUpSwitchedToSeparate && <p className={META}>{L.makeUpSwitched}</p>}
      {progress && <p className="text-warning-ink text-xs">{progress}</p>}
      {canDrawUpMakeUp && (
        <Link
          href={ADMIN_ROUTES.productionMakeUpFor(card.cardId, card.orderId)}
          className="text-accent-text text-xs font-medium hover:underline"
        >
          {MAKE_UP_DRAW_UP_LABELS.open}
        </Link>
      )}
    </li>
  );
}
