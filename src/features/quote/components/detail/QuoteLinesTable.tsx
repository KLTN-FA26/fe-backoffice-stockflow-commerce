"use client";

import { Boxes } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { displayedPriceCheck } from "@/features/quote/selectors";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";

import { purchasabilityReason } from "../../purchasability";
import { MONO } from "../copy";
import { LinePriceVerdictChip } from "../form/LinePriceVerdict";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Quote, QuoteLine } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.lines;
const P = QUOTE_FORM_LABELS.cartonPrice;
const money = (value: number) => formatMoney(value, "VND");
const DASH = <span className="text-ink-tertiary">—</span>;

/** Số hiển thị của dòng: đã chấp nhận → số chốt; còn lại → số đề xuất (đều do BE tính). */
export function lineFigures(line: QuoteLine) {
  const accepted = line.acceptedCartons != null;
  const unitPrice = accepted ? line.acceptedUnitPrice : line.proposedUnitPrice;
  const cartonPrice =
    (accepted ? line.acceptedCartonPrice : line.cartonPrice) ??
    (unitPrice != null && line.unitsPerCarton ? unitPrice * line.unitsPerCarton : null);
  return {
    cartons: accepted ? line.acceptedCartons : line.cartons,
    units: accepted ? (line.acceptedUnits ?? line.units) : line.units,
    unitPrice,
    cartonPrice,
    total: accepted ? line.acceptedLineTotal : line.proposedLineTotal,
    tax: accepted ? line.acceptedTax : line.proposedTax,
  };
}

/** Kiểm giá của từng dòng (14 BR-10): lần gửi duyệt của bản đang xem, không có thì kiểm tra lúc này của nháp. */
function checkedLines(quote: Quote): Map<number, boolean> {
  const { lines } = displayedPriceCheck(quote);
  return new Map(lines.map((line) => [line.lineNo, line.needsApproval]));
}

function SkuCell({ line }: { line: QuoteLine }) {
  const unsellable = purchasabilityReason(line.purchasability);
  return (
    <>
      <span className={`text-ink-primary block ${MONO}`}>{line.sku}</span>
      {/* BO-UX-18: tên thiết kế khi BE trả (R5-3), để nhận ra dòng không cần nhớ mã. */}
      {line.designName && (
        <span className="text-ink-secondary block text-xs">{line.designName}</span>
      )}
      <LinePrintFacts print={line.print} />
      {/* 01 BR-04: SKU không còn bán được → báo lý do ngay ở dòng. */}
      {unsellable && (
        <span className="text-danger mt-0.5 block text-xs font-medium">
          Không bán được: {unsellable}
        </span>
      )}
    </>
  );
}

function PriceCell({ line }: { line: QuoteLine }) {
  const figures = lineFigures(line);
  // Dòng lập trước F3 có nhiều bậc: giá thùng là giá ở số thùng của dòng, kèm các bậc để đối chiếu.
  return (
    <span className={MONO}>
      {figures.cartonPrice != null ? money(figures.cartonPrice) : DASH}
      {figures.unitPrice != null && (
        <span className="text-ink-secondary block text-xs">
          {P.perUnit(money(figures.unitPrice))}
        </span>
      )}
      {line.tiers.length > 1 && (
        <span className="text-ink-secondary block text-xs">
          {P.legacy}: {line.tiers.map((tier) => `≥${tier.minQuantity}`).join(" · ")} thùng
        </span>
      )}
    </span>
  );
}

function columns(quote: Quote): ColumnDef<QuoteLine>[] {
  const checks = checkedLines(quote);
  return [
    { key: "lineNo", header: L.no, cell: (line) => <span className={MONO}>{line.lineNo}</span> },
    {
      key: "sku",
      header: "SKU · thiết kế",
      className: "min-w-56",
      cell: (line) => <SkuCell line={line} />,
    },
    {
      key: "cartons",
      header: L.cartons,
      align: "right",
      cell: (line) => <span className={MONO}>{lineFigures(line).cartons ?? "—"}</span>,
    },
    {
      key: "units",
      header: L.units,
      align: "right",
      cell: (line) => (
        <span className={MONO}>
          {lineFigures(line).units.toLocaleString("vi-VN")}
          {line.unitsPerCarton != null && (
            <span className="text-ink-secondary block text-xs">
              {line.unitsPerCarton.toLocaleString("vi-VN")}/thùng
            </span>
          )}
        </span>
      ),
    },
    {
      key: "cartonPrice",
      header: P.label,
      align: "right",
      className: "min-w-36",
      cell: (line) => <PriceCell line={line} />,
    },
    {
      key: "total",
      header: L.amount,
      align: "right",
      cell: (line) => {
        const total = lineFigures(line).total;
        return (
          <span className={`text-ink-primary font-semibold ${MONO}`}>
            {total != null ? money(total) : "—"}
          </span>
        );
      },
    },
    {
      key: "tax",
      header: "Thuế (suất)",
      align: "right",
      cell: (line) => {
        const tax = lineFigures(line).tax;
        return (
          <span className={MONO}>
            {tax != null ? money(tax) : "—"}
            {line.taxRate != null && (
              <span className="text-ink-secondary block text-xs">{line.taxRate}%</span>
            )}
          </span>
        );
      },
    },
    {
      key: "check",
      header: L.check,
      cell: (line) => {
        const review = quote.priceReview;
        if (review?.revision === quote.revision && review.outcome === "APPROVED")
          return (
            <span
              className="text-positive-ink text-xs font-medium"
              title={[
                review.decidedByName,
                review.decidedAt ? formatDateTime(review.decidedAt) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              {QUOTE_PRICE_REVIEW_LABELS.section.approved}
            </span>
          );
        const needsApproval = checks.get(line.lineNo);
        return needsApproval === undefined ? null : (
          <LinePriceVerdictChip verdict={needsApproval ? "needsApproval" : "ok"} />
        );
      },
    },
  ];
}

/**
 * Bảng dòng báo giá theo thùng (GIAO-DIEN §2.2, backoffice-erp-ui B14 / B16): `DataTable` trong mục không khung; giá một
 * thùng (F3, ≈ đ/cái dưới) và kiểm giá thành một cột chip. Số liệu đọc nguyên từ BE, FE không tự tính giá. Thùng từng đợt
 * và phụ phí (nội bộ) nằm ở tab "Vận chuyển (nội bộ)".
 */
export function QuoteLinesTable({ quote }: { quote: Quote }) {
  return (
    <DetailSection title="Dòng báo giá" icon={Boxes} bare>
      <DataTable
        data={quote.lines}
        columns={columns(quote)}
        rowKey={(line) => line.id}
        pageSize={50}
      />
    </DetailSection>
  );
}
