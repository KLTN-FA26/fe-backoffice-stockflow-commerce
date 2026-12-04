"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { shippingFee, wholeOf } from "@/features/quote/shipping-estimate-rules";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";

import { MONO } from "../copy";

import { CartonSurchargeEditor } from "./CartonSurchargeEditor";
import { PlateFeeField } from "./PlateFeeField";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const F = QUOTE_FORM_LABELS.fees;

/**
 * Phí của báo giá (14 BR-17, BR-20 sửa 2026-12-01):
 * - Phí khuôn / bản in: BE tự thêm cho SKU sản xuất lần đầu khi lưu nháp; Sale nhập tiền (0 = miễn phí), bắt buộc
 *   trước khi gửi, và VAT riêng (pricing plan §3), gợi ý từ bảng phí khuôn mặc định. Không cho thêm tay (SKU đã từng sản xuất không có phí khuôn).
 * - Phí vận chuyển: một dòng, KHÔNG nhập tay — bằng Σ phụ phí / thùng × số thùng của các dòng (VC-1, VC-2, HOP-DONG-API
 *   shipping-fee §1.6); tổng 0 thì không có dòng.
 * - Phụ phí theo thùng (pricing plan §4): mỗi dòng một mức / thùng kèm lý do khách đọc; BE lập dòng CARTON_SURCHARGE. Nháp cũ có phí gõ tay mà chưa có phụ phí: báo lưu lại sẽ thay (O-13).
 */
export function QuoteFeesEditor({
  form,
  quote,
  step,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  step?: number;
}) {
  const [plateFees, lines] = useWatch({ control: form.control, name: ["plateFees", "lines"] });
  const fee = shippingFee(
    (lines ?? [])
      .filter((line) => (line.sku ?? "").trim() !== "")
      .map((line) => ({
        cartons: wholeOf(line.cartons) ?? 0,
        surcharge: wholeOf(line.shippingSurchargePerCarton),
      })),
  );
  const typed = quote?.shippingFeeDerived
    ? null
    : (quote?.fees.find((item) => item.kind === "SHIPPING_FEE")?.amount ?? null);

  return (
    <DetailPanel title={QUOTE_FORM_LABELS.sections.fees} step={step}>
      <div className="space-y-3">
        {/* Form mới: phí khuôn do BE thêm khi lưu nháp — không cần một câu nhắc. */}
        {quote && (plateFees ?? []).length === 0 && (
          <p className="text-ink-secondary text-sm">{F.plateNone}</p>
        )}
        {(plateFees ?? []).map((plate, index) => (
          <PlateFeeField key={plate.sku} form={form} index={index} sku={plate.sku} />
        ))}
        <CartonSurchargeEditor form={form} />
        {/* VC-1: read-only — the server derives the line from the surcharges on every save. */}
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 border-t border-(--table-line) px-3 pt-3 text-sm">
          <dt className="text-ink-secondary">
            {QUOTE_FEE_LABELS.SHIPPING_FEE}
            <span className="text-ink-secondary block text-xs">{F.shippingDerived}</span>
          </dt>
          <dd className="text-ink-primary text-right font-medium">
            {fee.fee > 0 ? (
              <span className={MONO}>{formatMoney(fee.fee, "VND")}</span>
            ) : (
              F.shippingNone
            )}
            {fee.missing > 0 && (
              <span className="text-warning-ink block text-xs font-normal">
                {F.shippingMissing(fee.missing)}
              </span>
            )}
          </dd>
        </dl>
        {typed !== null && (
          <Notice tone="warning">{F.legacyTyped(formatMoney(typed, "VND"))}</Notice>
        )}
      </div>
    </DetailPanel>
  );
}
