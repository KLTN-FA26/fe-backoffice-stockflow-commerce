"use client";

import { Boxes } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_SHIPPING_BUDGET_LABELS } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";

import { DetailSection } from "@/components/shared/DetailSection";

import { purchasabilityReason } from "../../purchasability";
import { MONO } from "../copy";

import type { QuoteLine } from "@/features/quote/types";

/** Số hiển thị của dòng: đã chấp nhận → số chốt; còn lại → số đề xuất (đều do BE tính). */
export function lineFigures(line: QuoteLine) {
  const accepted = line.acceptedCartons != null;
  return {
    cartons: accepted ? line.acceptedCartons : line.cartons,
    units: accepted ? (line.acceptedUnits ?? line.units) : line.units,
    unitPrice: accepted ? line.acceptedUnitPrice : line.proposedUnitPrice,
    total: accepted ? line.acceptedLineTotal : line.proposedLineTotal,
    tax: accepted ? line.acceptedTax : line.proposedTax,
  };
}

const TH = "px-3 py-2 font-medium";
const TD = "px-3 py-2 align-top";
const NUM = `${TD} text-right ${MONO}`;
const HEADERS: [string, boolean][] = [
  ["#", false],
  ["SKU · thiết kế", false],
  ["Thùng", true],
  ["Cái", true],
  ["MOQ (thùng)", true],
  ["Bậc giá (từ thùng → đ/cái)", false],
  ["Đơn giá", true],
  ["Thành tiền", true],
  ["Thuế (suất)", true],
];

/** Cột nội bộ của phí vận chuyển (VC-10, VC-2): thùng từng đợt, phụ phí / thùng — chỉ bản của nhân viên có. */
const FREIGHT_HEADERS: [string, boolean][] = [
  [QUOTE_FORM_LABELS.batchGrid.title, false],
  [QUOTE_SHIPPING_BUDGET_LABELS.surcharge.columns.surcharge, true],
];

/**
 * Bảng dòng báo giá theo thùng — số liệu đọc nguyên từ BE, FE không tự tính giá. Báo giá có phí vận chuyển theo ngân sách
 * (HOP-DONG-API shipping-fee §3.3 Q2) thêm hai cột nội bộ: số thùng từng đợt và phụ phí vận chuyển / thùng.
 */
export function QuoteLinesTable({ lines }: { lines: QuoteLine[] }) {
  const freight = lines.some(
    (line) => line.batchCartons != null || line.shippingSurchargePerCarton != null,
  );
  const headers = freight ? [...HEADERS, ...FREIGHT_HEADERS] : HEADERS;
  return (
    <DetailSection title="Dòng báo giá" icon={Boxes}>
      <div
        role="region"
        aria-label="Các dòng của báo giá"
        tabIndex={0}
        className="border-border-default bg-bg-surface focus-visible:ring-brand overflow-x-auto rounded-(--section-radius) border shadow-(--card-shadow) focus-visible:ring-2 focus-visible:outline-none"
      >
        <table className="w-full min-w-[880px] text-[0.8125rem]">
          <caption className="sr-only">Các dòng của báo giá</caption>
          <thead className="bg-bg-subtle text-ink-secondary border-b border-(--table-line) text-left">
            <tr>
              {headers.map(([label, right]) => (
                <th key={label} scope="col" className={`${TH} ${right ? "text-right" : ""}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--table-line)]">
            {lines.map((line) => {
              const figures = lineFigures(line);
              const unsellable = purchasabilityReason(line.purchasability);
              return (
                <tr key={line.id}>
                  <td className={`${TD} ${MONO}`}>{line.lineNo}</td>
                  <td className={TD}>
                    <span className={`text-ink-primary block ${MONO}`}>{line.sku}</span>
                    {/* BO-UX-18: tên thiết kế + quy cách thùng khi BE trả (R5-3), để nhận ra dòng không cần nhớ mã. */}
                    {line.designName && (
                      <span className="text-ink-secondary block text-xs">{line.designName}</span>
                    )}
                    {line.unitsPerCarton != null && (
                      <span className="text-ink-secondary block text-xs tabular-nums">
                        {line.unitsPerCarton.toLocaleString("vi-VN")} cái/thùng
                      </span>
                    )}
                    {/* 01 BR-04: SKU không còn bán được → báo lý do ngay ở dòng (khách không nhận được báo giá / đơn mới). */}
                    {unsellable && (
                      <span className="text-danger mt-0.5 block text-xs font-medium">
                        Không bán được: {unsellable}
                      </span>
                    )}
                  </td>
                  <td className={NUM}>{figures.cartons ?? "—"}</td>
                  <td className={NUM}>{figures.units.toLocaleString("vi-VN")}</td>
                  <td className={NUM}>{line.moq ?? "—"}</td>
                  <td className={TD}>
                    {line.tiers.length === 0 ? (
                      <span className="text-ink-tertiary">Chưa có giá</span>
                    ) : (
                      <ul className={MONO}>
                        {line.tiers.map((tier) => (
                          <li key={tier.minQuantity}>
                            ≥ {tier.minQuantity} → {formatMoney(tier.unitPrice, "VND")}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className={NUM}>
                    {figures.unitPrice != null ? formatMoney(figures.unitPrice, "VND") : "—"}
                  </td>
                  <td className={`${NUM} text-ink-primary font-semibold`}>
                    {figures.total != null ? formatMoney(figures.total, "VND") : "—"}
                  </td>
                  <td className={NUM}>
                    {figures.tax != null ? formatMoney(figures.tax, "VND") : "—"}
                    {line.taxRate != null && (
                      <span className="text-ink-secondary block text-xs">{line.taxRate}%</span>
                    )}
                  </td>
                  {freight && (
                    <>
                      <td className={`${TD} ${MONO}`}>{line.batchCartons?.join(" · ") ?? "—"}</td>
                      <td className={NUM}>
                        {line.shippingSurchargePerCarton != null
                          ? formatMoney(line.shippingSurchargePerCarton, "VND")
                          : "—"}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </DetailSection>
  );
}
