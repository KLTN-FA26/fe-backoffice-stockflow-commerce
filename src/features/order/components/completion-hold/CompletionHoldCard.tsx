"use client";

import {
  COMPLETION_HOLD_LABELS,
  COMPLETION_HOLD_REASON_LABELS,
  ORDER_PERMISSIONS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { ToneDot } from "@/components/shared/column-helpers";

import {
  allowedCompletionHoldActions,
  isCompletionHoldApplicable,
} from "../../completion-hold-lifecycle";
import { useCompletionHold } from "../../completion-hold-queries";
import { DeliverySettingRow, SETTING_NOTE_CLASS } from "../delivery/DeliverySettings";

import { HoldCompletionAction } from "./HoldCompletionAction";
import { ReleaseCompletionHoldAction } from "./ReleaseCompletionHoldAction";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { CompletionHoldGate } from "../../completion-hold-lifecycle";
import type { CompletionHold } from "../../completion-hold-schemas";
import type { Order } from "../../types";

const L = COMPLETION_HOLD_LABELS.card;

interface CompletionHoldCardProps {
  order: Pick<Order, "orderId" | "orderNumber"> & CompletionHoldGate;
  can: (code: PermissionCode) => boolean;
}

/**
 * Dòng "Giữ hoàn tất" trên chi tiết đơn (WF-05 GH-2; BE `GET /orders/{id}/completion-hold`): khi đang giữ hiện lý do, ghi
 * chú, ai / lúc nào giữ và nút "Gỡ giữ"; khi chưa giữ hiện nút "Giữ hoàn tất" cho người có `sales-order-holds:UPDATE`.
 * Đơn đã qua hoàn tất mà không có lần giữ nào đang mở → không hiện. UI-only — Backend phải re-check.
 */
export function CompletionHoldCard({ order, can }: CompletionHoldCardProps) {
  const canRead = can(ORDER_PERMISSIONS.read);
  const query = useCompletionHold(order.orderId, { enabled: canRead });
  if (!canRead || query.isPending) return null;
  if (query.isError) {
    if (!isCompletionHoldApplicable(order)) return null;
    return (
      <DeliverySettingRow label={L.title}>
        <span role="alert" className="text-danger font-normal">
          {L.failed}
        </span>
      </DeliverySettingRow>
    );
  }
  const hold = query.data;
  const actions = allowedCompletionHoldActions(order, hold, can);
  if (!hold && actions.length === 0) return null;
  return (
    <DeliverySettingRow
      label={L.title}
      action={
        actions.length > 0 &&
        (actions.includes("release") ? (
          <ReleaseCompletionHoldAction order={order} />
        ) : (
          <HoldCompletionAction order={order} />
        ))
      }
    >
      {hold ? <HoldDetails hold={hold} /> : <span title={L.notHeldHint}>{L.notHeld}</span>}
    </DeliverySettingRow>
  );
}

function HoldDetails({ hold }: { hold: CompletionHold }) {
  return (
    <>
      <ToneDot tone="warning" label={L.held} />
      <span className={`${SETTING_NOTE_CLASS} font-normal`}>{L.heldHint}</span>
      <dl className="mt-2 grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.8125rem] font-normal">
        <HoldFact label={L.reason}>{COMPLETION_HOLD_REASON_LABELS[hold.reasonCode]}</HoldFact>
        {hold.note && (
          <HoldFact label={L.note}>
            <span className="whitespace-pre-wrap">{hold.note}</span>
          </HoldFact>
        )}
        <HoldFact label={L.heldAt}>{formatDateTime(hold.heldAt)}</HoldFact>
        <PersonRow label={L.heldBy} name={hold.heldByName} />
        {hold.releasedAt && (
          <>
            <HoldFact label={L.releasedAt}>{formatDateTime(hold.releasedAt)}</HoldFact>
            <PersonRow label={L.releasedBy} name={hold.releasedByName} />
          </>
        )}
      </dl>
    </>
  );
}

function HoldFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-ink-primary min-w-0 break-words">{children}</dd>
    </>
  );
}

/**
 * Người giữ / người gỡ: tên BE kèm (`heldByName` / `releasedByName`, issue #286). BE chưa gửi tên → bỏ dòng, không hiện
 * UUID người dùng (BO-UX-6), không đoán tên.
 */
function PersonRow({ label, name }: { label: string; name: string | null }) {
  return name ? <HoldFact label={label}>{name}</HoldFact> : null;
}
