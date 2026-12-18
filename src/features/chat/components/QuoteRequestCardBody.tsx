"use client";

import { FilePlus2 } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  ADMIN_ROUTES,
  CHAT_UNKNOWN_LABELS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { formatDesiredDelivery } from "@/lib/format/delivery-window";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Button } from "@/components/ui/button";

import {
  DESIGN_STATUS_LABELS,
  designWaitNote,
  offersConfirmRequest,
  quoteRequestView,
} from "../selectors";
import { RequestOutcome } from "./projects/RequestOutcome";

import type { ChatCard, ChatMessage } from "../schemas";

/** Ai chốt được yêu cầu từ thẻ ở hội thoại này (người phụ trách / giám sát) và câu giải thích khi không. */
export interface QuoteGate {
  allowed: boolean;
  hint: string | null;
}

/** BO-UX-6: trạng thái thiết kế bằng chữ, không bao giờ là mã BE. */
const designStatusLabel = (status: string | null) =>
  status ? (DESIGN_STATUS_LABELS[status] ?? CHAT_UNKNOWN_LABELS.designStatus) : null;

/**
 * Thẻ yêu cầu báo giá: thiết kế, số thùng, ngày giao mong muốn; "Chốt yêu cầu" theo `card.staffActions` (`CONFIRM_REQUEST`,
 * HOP-DONG-API §6.9) mở màn chốt yêu cầu xin giá (`?quoteRequestId=`) — không gọi server; trừ thẻ yêu cầu từng bản cũ.
 */
export function QuoteRequestCardBody({
  card,
  quoteGate,
}: {
  /** Kept for the card bodies' common props; "Chốt yêu cầu" no longer posts to the message. */
  message: ChatMessage;
  card: ChatCard;
  quoteGate: QuoteGate;
}) {
  const view = quoteRequestView(card);
  const waitNote = designWaitNote(view);
  const router = useRouter();
  // The frontend checks approval independently of the backend's offered action (owner 2026-12-05).
  const offered = offersConfirmRequest(card);
  // Chốt yêu cầu là tạo yêu cầu xin giá — thiếu `sales-pricing-requests:CREATE` thì không hiện nút.
  // UI-only, Backend phải re-check (POST /pricing-requests đòi quyền này).
  const mayConfirm = useCan(PRICING_REQUEST_PERMISSIONS.create);
  const canCreate = offered && mayConfirm;
  const designStatus = designStatusLabel(view.designStatus);
  // Kế hoạch 2 §C: khách chọn nhiều ngày giao → "Khách muốn giao N đợt: …" thay cho một ngày.
  const desiredDays =
    view.desiredDeliveryDates.length > 1 ? formatDesiredDelivery(view.desiredDeliveryDates) : null;
  return (
    <div className="space-y-1">
      <RequestOutcome value={card.payload} />
      <div className="font-medium">{view.title ?? L.requestCard.design}</div>
      {view.scope === "DESIGN" ? (
        <div className="text-ink-secondary">
          {view.cartons != null && L.requestCard.cartons(view.cartons)}
          {!desiredDays &&
            view.desiredDeliveryDate &&
            L.requestCard.delivery(formatDate(view.desiredDeliveryDate))}
          {designStatus && ` · ${designStatus}`}
        </div>
      ) : (
        <>
          {view.approvedCount !== null && view.lineCount !== null && (
            <div className="text-ink-secondary tabular-nums">
              {L.requestCard.approved(view.approvedCount, view.lineCount)}
            </div>
          )}
          <ul className="text-ink-secondary">
            {view.lines.map((line, i) => (
              <li key={i}>
                {line.designName} — {L.requestCard.cartons(line.cartons)} (
                {designStatusLabel(line.designStatus) ?? CHAT_UNKNOWN_LABELS.designStatus})
                {line.returnReason && (
                  <span className="text-warning-ink block">
                    {L.requestCard.returned(line.returnReason)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {desiredDays && <div className="text-ink-secondary">{desiredDays}</div>}
      {view.closeReason && (
        <div className="text-ink-tertiary">{L.requestCard.closed(view.closeReason)}</div>
      )}
      {view.returnReason && (
        <div className="text-warning-ink">{L.requestCard.returned(view.returnReason)}</div>
      )}
      {view.quoteId && (
        // AUTH-8: thiếu quyền mở trang báo giá thì chỉ hiện chữ
        <PermittedLink
          permission={QUOTE_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.quotes.detail(view.quoteId)}
          className="text-accent-text hover:underline"
          plainClassName="text-ink-secondary block"
        >
          {L.requestCard.quote(view.quoteNumber)}
        </PermittedLink>
      )}
      {view.pricingRequestNumber && !view.quoteId && (
        <div className="text-ink-secondary">
          {L.requestCard.pricingRequest(view.pricingRequestNumber)}
        </div>
      )}
      {!view.quoteId && card.state === "OPEN" && waitNote && (
        <div className="text-ink-tertiary">{waitNote}</div>
      )}
      {canCreate && view.requestId && (
        <Button
          size="sm"
          disabled={!quoteGate.allowed || !!waitNote}
          title={waitNote ?? quoteGate.hint ?? undefined}
          onClick={() =>
            router.push(
              ADMIN_ROUTES.pricingRequests.create({ quoteRequestId: view.requestId ?? undefined }),
            )
          }
        >
          <FilePlus2 className="size-3.5" /> {L.requestCard.create}
        </Button>
      )}
      {canCreate && !quoteGate.allowed && quoteGate.hint && (
        <div className="text-ink-tertiary">{quoteGate.hint}</div>
      )}
    </div>
  );
}
