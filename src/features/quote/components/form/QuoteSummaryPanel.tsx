"use client";

import { useWatch } from "react-hook-form";

import {
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_FALLBACK_LABEL,
  CUSTOMER_PERMISSIONS,
} from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { formatMoney } from "@/lib/format/money";
import { useCan } from "@/lib/auth";
import { useCustomerRef } from "@/lib/references/customer-lookup";
import { useCustomerCreditPosition } from "@/features/quote/queries";
import { notReadyPlateFees, plateFeeReasonLabel } from "@/features/quote/selectors";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { LinePriceVerdictChip } from "./LinePriceVerdict";

import type { UseFormReturn } from "react-hook-form";
import type { DraftPriceCheck } from "./useLinePriceCheck";
import type { LinePriceVerdict } from "@/features/quote/selectors";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const S = QUOTE_FORM_LABELS.summary;

export interface LineVerdictRow {
  lineNo: number;
  sku: string;
  name: string | null;
  verdict: LinePriceVerdict;
}
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * Hạn mức / dư nợ của khách (BE `CreditPositionResponse`) khi người dùng được xem công nợ khách
 * (`customer-credit-profiles:READ`, UI-only). Không tải được thì không hiện — không chặn việc lập báo giá.
 */
function CreditFacts({ customerId }: { customerId: string }) {
  const canRead = useCan(CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read);
  const query = useCustomerCreditPosition(customerId, canRead);
  const credit = query.data;
  if (!credit) return null;
  const money = (value: number) => formatMoney(value, "VND");
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 pt-1 text-xs">
      {credit.creditLimit == null ? (
        <>
          <dt className="text-ink-secondary">{S.credit.limit}</dt>
          <dd className="text-ink-tertiary text-right">{S.credit.noCredit}</dd>
        </>
      ) : (
        <>
          <dt className="text-ink-secondary">{S.credit.limit}</dt>
          <dd className={`text-right ${MONO}`}>{money(credit.creditLimit)}</dd>
          <dt className="text-ink-secondary">{S.credit.exposure}</dt>
          <dd className={`text-right ${MONO}`}>{money(credit.exposure)}</dd>
          <dt className="text-ink-secondary">{S.credit.available}</dt>
          <dd className={`text-ink-primary text-right font-medium ${MONO}`}>
            {money(credit.availableCredit ?? 0)}
          </dd>
        </>
      )}
      {credit.hasOverdue && (
        <dd className="text-warning-ink col-span-2 pt-0.5 font-medium">
          {S.credit.overdue(money(credit.overdueAmount ?? 0))}
        </dd>
      )}
    </dl>
  );
}

/**
 * Khách của báo giá: tên, MST (khi xem được khách), mã khách (BE trả trên báo giá đã lưu), hạn mức / dư nợ (khi xem được
 * công nợ).
 */
function CustomerCard({ customerId, quote }: { customerId: string; quote?: Quote }) {
  const canRead = useCan(CUSTOMER_PERMISSIONS.read);
  const ref = useCustomerRef(customerId, canRead);
  const name = ref.data?.fullName ?? quote?.customerName ?? CUSTOMER_FALLBACK_LABEL;
  const facts = [
    ref.data?.taxCode ? S.taxCode(ref.data.taxCode) : null,
    quote?.customerCode ? S.customerCode(quote.customerCode) : null,
  ].filter((fact): fact is string => fact !== null);
  return (
    <DetailPanel title={S.customer}>
      <div className="space-y-1">
        <p className="text-ink-primary text-sm font-semibold break-words">{name}</p>
        {facts.length > 0 && <p className="text-ink-secondary text-xs">{facts.join(" · ")}</p>}
        <CreditFacts customerId={customerId} />
      </div>
    </DetailPanel>
  );
}

/**
 * Kiểm tra giá từng dòng, cập nhật khi gõ (14 BR-10, xem trước của BE `QuotePriceCheck`): dòng cần duyệt lên đầu; tất cả
 * đạt thì một dòng tóm tắt "n/n dòng đạt giá".
 */
function PriceCheckCard({
  rows,
  plates,
}: {
  rows: readonly LineVerdictRow[];
  /** Plate fees the BE could not decide at the last save (`notReadyPlateFees`), each still a SKU of the form. */
  plates: readonly { sku: string; reason: string }[];
}) {
  const ok = rows.filter((row) => row.verdict === "ok").length;
  const approval = rows.filter((row) => row.verdict === "needsApproval").length;
  const noCost = rows.filter((row) => row.verdict === "noPrice").length;
  const flagged = approval + noCost + plates.length;
  // Below the floor goes to the Sales Manager; no cost cannot be sent at all (409 QUOTE_PRICING_NOT_READY).
  const flaggedText = [
    approval > 0 ? S.needsApproval(approval) : null,
    noCost > 0 ? PL.summary.notReady(noCost) : null,
    plates.length > 0 ? PL.summary.plateNotReady(plates.length) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const rank = (verdict: LinePriceVerdict) =>
    verdict === "needsApproval" ? 0 : verdict === "noPrice" ? 1 : verdict === "unknown" ? 2 : 3;
  const sorted = [...rows].sort((a, b) => rank(a.verdict) - rank(b.verdict) || a.lineNo - b.lineNo);
  return (
    <DetailPanel title={S.checkTitle}>
      <div className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">{S.noLines}</p>
        ) : (
          <>
            <p
              aria-live="polite"
              className={`text-[0.8125rem] font-medium ${
                flagged > 0
                  ? "text-warning-ink"
                  : ok === rows.length
                    ? "text-positive-ink"
                    : "text-ink-secondary"
              }`}
            >
              {flagged > 0
                ? flaggedText
                : ok === rows.length
                  ? S.allOk(ok, rows.length)
                  : S.pending}
            </p>
            {/* Tất cả đạt: chỉ tóm tắt; có dòng cần chú ý: liệt kê, dòng cần duyệt trước (bo-09). */}
            {plates.length > 0 && (
              <ul className="text-warning-ink text-[0.8125rem]">
                {plates.map((plate) => (
                  <li key={plate.sku}>{PL.send.blockPlateNotReady(plate.sku, plate.reason)}</li>
                ))}
              </ul>
            )}
            {ok < rows.length && (
              <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
                {sorted.map((row) => (
                  <li key={row.lineNo} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="min-w-0">
                      <span
                        className="text-ink-primary line-clamp-2 break-words"
                        title={row.name ?? row.sku}
                      >
                        {row.lineNo}. {row.name ?? row.sku}
                      </span>
                      {row.name && (
                        <span className={`text-ink-tertiary block truncate text-xs ${MONO}`}>
                          {row.sku}
                        </span>
                      )}
                    </span>
                    <LinePriceVerdictChip verdict={row.verdict} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </DetailPanel>
  );
}

/**
 * The saved draft's plate fees that cannot be decided (the live check of the form measures breaks only), for the SKUs the
 * form still has: a retired set nobody decided to make again is said as such, never as a line without a cost.
 */
function formPlates(quote: Quote | undefined, rows: readonly LineVerdictRow[]) {
  const skus = new Set(rows.map((row) => row.sku.trim().toUpperCase()));
  return notReadyPlateFees(quote?.priceCheck)
    .filter((fee) => skus.has(fee.sku.trim().toUpperCase()))
    .map((fee) => ({
      sku: fee.sku,
      reason: plateFeeReasonLabel(fee.reason),
    }));
}

/**
 * Cột phải của form báo giá (GIAO-DIEN §1.2, gọn): khách (MST, hạn mức, còn dùng), kiểm tra giá từng dòng (một dòng tóm
 * tắt + dòng cần duyệt). Nút Lưu / Gửi ở thanh dưới (`FormBottomBar`), tạm tính dưới bảng dòng hàng.
 */
export function QuoteSummaryPanel({
  quote,
  rows,
}: {
  quote: Quote;
  rows: readonly LineVerdictRow[];
}) {
  return (
    // Side by side at the top of the form; stacked once they stand in its side column (`QuoteForm`).
    <div className="grid grid-cols-2 items-start gap-4 @min-[88rem]/quote:grid-cols-1">
      <CustomerCard customerId={quote.customerId} quote={quote} />
      <PriceCheckCard rows={rows} plates={formPlates(quote, rows)} />
    </div>
  );
}

/**
 * Every line that names a SKU with its verdict from the draft's one price check (`useDraftPriceCheck`) — for the summary
 * card and the send button's label. A line the check has not measured (no whole cartons, no answer yet) reads "unknown".
 */
export function useLineVerdicts(
  form: UseFormReturn<QuoteFormValues>,
  priceCheck: DraftPriceCheck,
  quote: Quote,
): LineVerdictRow[] {
  const lines = useWatch({ control: form.control, name: "lines" });
  const bySku = new Map(quote.lines.map((line) => [line.sku.trim().toUpperCase(), line]));
  return (lines ?? []).flatMap((line, index) => {
    const sku = line.sku?.trim().toUpperCase() ?? "";
    if (!sku) return [];
    const saved = bySku.get(sku);
    const name = saved?.designName ?? saved?.productName ?? null;
    return [
      {
        lineNo: index + 1,
        sku,
        name: name && name !== sku ? name : null,
        verdict: priceCheck.lineAt(index).verdict,
      },
    ];
  });
}
