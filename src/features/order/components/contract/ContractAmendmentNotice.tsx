"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { CONTRACT_AMENDMENT_LABELS as A } from "@/constants/labels-quote-amendment";

import { NoticeStrip } from "@/components/shared/NoticeStrip";

import type { ContractAmendmentState } from "../../contract-amendment";

/**
 * Hợp đồng chưa gửi / ký được vì báo giá bổ sung (flow audit 2026-12-03 §6.4): báo giá bổ sung đang mở (kèm link mở nó),
 * hoặc lịch giao / đợt thanh toán lệch với đơn đã sửa. Id `contract-send-blocked` như dải chặn gửi khác (nút Gửi trỏ tới).
 * `customerWaits`: the customer cannot sign meanwhile either - the same cause, so it is said here and not in a second strip.
 */
export function ContractAmendmentNotice({
  amendment,
  customerWaits = false,
}: {
  amendment: ContractAmendmentState;
  customerWaits?: boolean;
}) {
  if (!amendment.blocked) return null;
  const open = amendment.supplement;
  const link = "text-accent-text shrink-0 font-medium hover:underline";
  return (
    <div id="contract-send-blocked">
      <NoticeStrip
        tone="warning"
        action={
          amendment.mergeHref ? (
            <Link href={amendment.mergeHref} className={link}>
              {F.mergeAsks}
            </Link>
          ) : (
            open && (
              <Link
                href={
                  open.status === "DRAFT"
                    ? ADMIN_ROUTES.quotes.edit(open.quoteId)
                    : ADMIN_ROUTES.quotes.detail(open.quoteId)
                }
                className={link}
              >
                {A.openSupplement}
              </Link>
            )
          )
        }
      >
        <span>{amendment.blocked}</span>
        {customerWaits && (
          <>
            {" · "}
            <span>{F.supplementPreparing}</span>
          </>
        )}
      </NoticeStrip>
    </div>
  );
}
