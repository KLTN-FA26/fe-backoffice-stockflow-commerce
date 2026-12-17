"use client";

import { useWatch } from "react-hook-form";

import {
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_FALLBACK_LABEL,
  CUSTOMER_PERMISSIONS,
} from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { useCan } from "@/lib/auth";
import { useCustomerRef } from "@/lib/references/customer-lookup";
import { useCustomerCreditPosition } from "@/features/quote/queries";
import { formLinePrice, verdictOfCheck } from "@/features/quote/carton-price";
import { Card } from "@/components/shared/Card";

import { LinePriceVerdictChip } from "./LinePriceVerdict";
import { skuLabel } from "./QuoteSkuField";
import { useQuotePriceCheck } from "./useLinePriceCheck";

import type { UseFormReturn } from "react-hook-form";
import type { LinePriceVerdict } from "@/features/quote/selectors";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";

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
    <Card className="space-y-1">
      <h2 className="text-ink-secondary text-xs font-medium">{S.customer}</h2>
      <p className="text-ink-primary text-sm font-semibold break-words">{name}</p>
      {facts.length > 0 && <p className="text-ink-secondary text-xs">{facts.join(" · ")}</p>}
      <CreditFacts customerId={customerId} />
    </Card>
  );
}

/**
 * Kiểm tra giá từng dòng, cập nhật khi gõ (14 BR-10, xem trước của BE `QuotePriceCheck`): dòng cần duyệt lên đầu; tất cả
 * đạt thì một dòng tóm tắt "n/n dòng đạt giá".
 */
function PriceCheckCard({ rows }: { rows: readonly LineVerdictRow[] }) {
  const ok = rows.filter((row) => row.verdict === "ok").length;
  const flagged = rows.filter(
    (row) => row.verdict === "needsApproval" || row.verdict === "noPrice",
  ).length;
  const rank = (verdict: LinePriceVerdict) =>
    verdict === "needsApproval" ? 0 : verdict === "noPrice" ? 1 : verdict === "unknown" ? 2 : 3;
  const sorted = [...rows].sort((a, b) => rank(a.verdict) - rank(b.verdict) || a.lineNo - b.lineNo);
  return (
    <Card className="space-y-2">
      <h2 className="text-ink-primary text-sm font-semibold">{S.checkTitle}</h2>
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
              ? S.needsApproval(flagged)
              : ok === rows.length
                ? S.allOk(ok, rows.length)
                : S.pending}
          </p>
          {/* Tất cả đạt: chỉ tóm tắt; có dòng cần chú ý: liệt kê, dòng cần duyệt trước (bo-09). */}
          {ok < rows.length && (
            <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
              {sorted.map((row) => (
                <li key={row.lineNo} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0">
                    <span className="text-ink-primary block truncate">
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
    </Card>
  );
}

/**
 * Cột phải của form báo giá (GIAO-DIEN §1.2, gọn): khách (MST, hạn mức, còn dùng), kiểm tra giá từng dòng (một dòng tóm
 * tắt + dòng cần duyệt). Nút Lưu / Gửi ở thanh dưới (`FormBottomBar`), tạm tính dưới bảng dòng hàng.
 */
export function QuoteSummaryPanel({
  customerId,
  quote,
  customerSkus,
  rows,
}: {
  customerId: string;
  quote?: Quote;
  customerSkus: readonly CustomerSku[];
  rows: readonly LineVerdictRow[];
}) {
  return (
    <div className="space-y-3">
      {customerId && <CustomerCard customerId={customerId} quote={quote} />}
      {customerId && customerSkus.length > 0 && <PriceCheckCard rows={rows} />}
    </div>
  );
}

/**
 * The BE's price check of every line that names a SKU (ADR-0021, `POST /quotes/price-check` in one call) — for the
 * summary card and the send button's label. A line the form cannot measure yet (no whole cartons) reads "unknown".
 */
export function useLineVerdicts(
  form: UseFormReturn<QuoteFormValues>,
  customerId: string,
  customerSkus: readonly CustomerSku[],
): LineVerdictRow[] {
  const lines = useWatch({ control: form.control, name: "lines" });
  const bySku = new Map(customerSkus.map((sku) => [sku.sku.trim().toUpperCase(), sku]));
  const named = (lines ?? []).flatMap((line, index) => {
    const sku = line.sku?.trim().toUpperCase() ?? "";
    return sku ? [{ index, sku, line, sent: formLinePrice(sku, line) }] : [];
  });
  const sent = named.flatMap((row) => (row.sent ? [row.sent] : []));
  const check = useQuotePriceCheck(customerId, sent);
  return named.map(({ index, sku, sent: request }) => {
    const option = bySku.get(sku);
    const name = option ? skuLabel(option) : null;
    const position = request ? sent.indexOf(request) + 1 : 0;
    const tier = check?.tiers.find((item) => item.lineNo === position);
    return {
      lineNo: index + 1,
      sku,
      name: name && name !== sku ? name : null,
      verdict: tier ? verdictOfCheck(tier.verdict) : "unknown",
    };
  });
}
