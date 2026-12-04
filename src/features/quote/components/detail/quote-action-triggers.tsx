"use client";

import { CheckCircle2, FileOutput, FilePenLine, Send, Undo2 } from "lucide-react";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { QUOTE_WITHDRAWAL_LABELS } from "@/constants/labels-quote-project";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import type { StaffQuoteAction } from "@/features/quote/lifecycle";
import type { PriceReviewDialog } from "../price-review/PriceReviewDialogs";
import type { QuoteDialog } from "./QuoteActionDialogs";

/**
 * Nút của các việc có thể làm nút chính trên header báo giá (duyệt giá, gửi, mở bản sửa, tạo đơn). Cùng một nút dùng được
 * ở ngoài (nền đậm) lẫn trong menu "⋯" — `ActionTrigger` tự đổi dáng.
 */
export function quoteActionTrigger(
  action: StaffQuoteAction,
  ctx: {
    sendLabel: string;
    sendBlocked: string | null;
    /** Q7: why the Sales Manager may not approve the prices yet (a customer merge ask waits), or null. */
    approveBlocked?: string | null;
    convertBlocked?: string | null;
    /** BR-S12: người xem không được làm trên khách này — lý do (tắt Gửi / Mở bản sửa). */
    ownerBlocked: string | null;
    revising: boolean;
    openDialog: (dialog: QuoteDialog) => void;
    openReview: (dialog: PriceReviewDialog) => void;
  },
) {
  switch (action) {
    case "approvePrice":
      return (
        <ActionTrigger
          icon={CheckCircle2}
          label={QUOTE_PRICE_REVIEW_LABELS.action.approve}
          disabled={!!ctx.approveBlocked}
          title={ctx.approveBlocked ?? undefined}
          onClick={() => ctx.openReview("approvePrice")}
        />
      );
    case "send":
      return (
        <ActionTrigger
          icon={Send}
          label={ctx.sendLabel}
          disabled={!!ctx.sendBlocked || !!ctx.ownerBlocked}
          title={ctx.ownerBlocked ?? ctx.sendBlocked ?? undefined}
          onClick={() => ctx.openDialog("send")}
        />
      );
    case "revise":
      return (
        <ActionTrigger
          icon={FilePenLine}
          label="Mở bản sửa"
          loading={ctx.revising}
          disabled={!!ctx.ownerBlocked}
          title={ctx.ownerBlocked ?? undefined}
          onClick={() => ctx.openDialog("revise")}
        />
      );
    case "withdraw":
      // Flow audit 2026-12-03 §3.3: không phải nút chính — chỉ trong menu "⋯" của báo giá đã gửi.
      return (
        <ActionTrigger
          icon={Undo2}
          label={QUOTE_WITHDRAWAL_LABELS.action}
          disabled={!!ctx.ownerBlocked}
          title={ctx.ownerBlocked ?? undefined}
          onClick={() => ctx.openDialog("withdraw")}
        />
      );
    case "convert":
      return (
        <ActionTrigger
          icon={FileOutput}
          label="Tạo đơn"
          disabled={!!ctx.convertBlocked}
          title={ctx.convertBlocked ?? undefined}
          onClick={() => ctx.openDialog("convert")}
        />
      );
    default:
      return null;
  }
}
