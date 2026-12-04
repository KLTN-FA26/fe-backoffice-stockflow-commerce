"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { CONTRACT_AMENDMENT_LABELS as A } from "@/constants/labels-quote-amendment";

import { Notice } from "@/components/shared/Notice";

import type { ContractAmendmentState } from "../../contract-amendment";

/**
 * Hợp đồng chưa gửi / ký được vì báo giá bổ sung (flow audit 2026-12-03 §6.4): báo giá bổ sung đang mở (kèm link mở nó),
 * hoặc lịch giao / đợt thanh toán lệch với đơn đã sửa. Id `contract-send-blocked` như dải chặn gửi khác (nút Gửi trỏ tới).
 */
export function ContractAmendmentNotice({ amendment }: { amendment: ContractAmendmentState }) {
  if (!amendment.blocked) return null;
  const open = amendment.supplement;
  return (
    <div id="contract-send-blocked">
      <Notice tone="warning">
        <span>
          {amendment.blocked}{" "}
          {amendment.mergeHref && (
            <Link
              href={amendment.mergeHref}
              className="text-accent-text font-medium hover:underline"
            >
              {F.mergeAsks}
            </Link>
          )}
          {!amendment.mergeHref && open && (
            <Link
              href={
                open.status === "DRAFT"
                  ? ADMIN_ROUTES.quotes.edit(open.quoteId)
                  : ADMIN_ROUTES.quotes.detail(open.quoteId)
              }
              className="text-accent-text font-medium hover:underline"
            >
              {A.openSupplement}
            </Link>
          )}
        </span>
      </Notice>
    </div>
  );
}
