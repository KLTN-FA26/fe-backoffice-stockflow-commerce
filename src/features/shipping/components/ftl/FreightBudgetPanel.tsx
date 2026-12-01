"use client";

import { FREIGHT_BUDGET_STATUS } from "@/constants/freight";
import { FREIGHT_BOOKING_LABELS as FB, FREIGHT_CHECK_LABELS } from "@/constants/labels-freight";

import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import {
  freightCheckOf,
  freightPanelState,
  overrunPercent,
} from "@/features/shipping/freight-selectors";

import { Skeleton } from "@/components/shared/Skeleton";

import { MONO } from "../primitives";
import { FreightReviewNotice } from "./FreightReviewNotice";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { FreightBudget } from "@/features/shipping/types";

const DASH = "—";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-tertiary text-xs">{label}</dt>
      <dd className={`text-ink-primary text-[0.8125rem] font-medium ${MONO}`}>{children}</dd>
    </div>
  );
}

const money = (amount: number | null | undefined) =>
  amount == null ? DASH : formatMoney(amount, "VND");

/**
 * Ngân sách của chuyến trên hộp đặt xe (QUYET-DINH VC-11, VC-12; HOP-DONG-API §1.9–§1.10): ngân sách của hàng trên xe, ngưỡng
 * đang dùng, mức bắt đầu cần duyệt, giá đang đặt (chưa VAT) và % chênh; rồi việc tiếp theo — đặt luôn, đã được duyệt, đang
 * chờ duyệt, hoặc "Gửi duyệt vượt ngân sách". Chỉ chuyến đủ ngân sách được kiểm (`freightCheck`, review fix 2026-12-01):
 * chuyến không có hoặc chưa đủ ngân sách (có đơn trước khi áp dụng) nói vì sao không kiểm. Chỉ báo trước:
 * nút đặt xe không bị khoá, BE quyết định (409 FREIGHT_OVERRUN_APPROVAL_REQUIRED).
 */
export function FreightBudgetPanel({
  query,
  price,
  carrierId,
  carrierName,
  onRequest,
}: {
  query: UseQueryResult<FreightBudget>;
  price: number | null;
  carrierId: string;
  carrierName: string | null;
  onRequest: () => void;
}) {
  return (
    <section aria-label={FB.panelTitle} className="flex flex-col gap-1.5">
      <p className="text-ink-secondary text-xs font-medium">{FB.panelTitle}</p>
      {query.isPending ? (
        <FreightBudgetSkeleton />
      ) : query.isError ? (
        <p className="text-ink-tertiary text-xs">{FB.panelFailed}</p>
      ) : (
        <FreightBudgetBody
          budget={query.data}
          price={price}
          carrierId={carrierId}
          carrierName={carrierName}
          onRequest={onRequest}
        />
      )}
    </section>
  );
}

/** First load in the shape of the facts below (api-conventions: skeleton, not a sentence): five label / value pairs. */
function FreightBudgetSkeleton() {
  return (
    <div
      role="status"
      aria-label={FB.panelLoading}
      className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3"
    >
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="space-y-1">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-28 max-w-full" />
        </div>
      ))}
    </div>
  );
}

function FreightBudgetBody({
  budget,
  price,
  carrierId,
  carrierName,
  onRequest,
}: {
  budget: FreightBudget;
  price: number | null;
  carrierId: string;
  carrierName: string | null;
  onRequest: () => void;
}) {
  const state = freightPanelState(budget, { carrierId, price });
  // §1.9 review fix 2026-12-01: only a FULL trip is checked; NONE / PARTIAL book as before and say why
  if (state === "skipped")
    return (
      <>
        <p className="text-ink-secondary text-xs">{FREIGHT_CHECK_LABELS[freightCheckOf(budget)]}</p>
        {budget.budgetStatus === FREIGHT_BUDGET_STATUS.PARTIAL && (
          <p className="text-ink-tertiary text-xs">
            {FB.cartonsWithoutBudget(budget.cartonsWithoutBudget, budget.cartons)}
          </p>
        )}
      </>
    );
  const overrun = overrunPercent(price, budget.freightBudget);
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
        <Fact label={FB.budget}>{money(budget.freightBudget)}</Fact>
        <Fact label={FB.threshold}>{formatRatePercent(budget.thresholdPercent)}</Fact>
        <Fact label={FB.approvalLimit}>{money(budget.approvalLimit)}</Fact>
        <Fact label={FB.price}>{price == null ? DASH : money(price)}</Fact>
        <Fact label={FB.overrun}>{overrun == null ? DASH : formatRatePercent(overrun)}</Fact>
      </dl>
      <FreightReviewNotice
        state={state}
        budget={budget}
        price={price}
        overrun={overrun}
        carrierId={carrierId}
        carrierName={carrierName}
        onRequest={onRequest}
      />
    </>
  );
}
