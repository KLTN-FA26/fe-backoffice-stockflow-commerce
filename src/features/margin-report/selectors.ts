/**
 * Báo cáo biên — hàm thuần: kỳ từ URL, tham số gửi BE, vùng giá thấp nhất của một dòng, lựa chọn của bộ lọc.
 */

import { ADMIN_ROUTES } from "@/constants";
import { REPORTING_LIMITS } from "@/constants/reporting";
import { presetRange, validateRange } from "@/lib/date-range";
import { formatRatePercent } from "@/lib/format/number";

import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";
import { PRICE_ZONES } from "@/constants/quote-costing";

import type { DateRange, RangeError } from "@/lib/date-range";
import type { MarginReportBasis, PriceZone } from "@/constants/quote-costing";
import type { MarginRow, MarginSummary } from "./types";

/** Bộ lọc — đúng tên tham số BE `GET /reports/margins/{quotes|orders|summary}` (và `/export`). */
export interface MarginFilter {
  basis: MarginReportBasis;
  from: string;
  to: string;
  salesUserId?: string | undefined;
  customerId?: string | undefined;
  printProductTypeId?: string | undefined;
  zone?: PriceZone | undefined;
  belowCostOnly?: boolean | undefined;
}

/**
 * Kỳ đang xem: ngày trên URL, thiếu thì 30 ngày gần nhất giờ Việt Nam (mặc định của BE `ReportPeriod`). Khoảng sai / quá
 * 366 ngày trả lỗi để màn báo và không gọi BE (BE trả 400 VALIDATION_FAILED).
 */
export function resolvePeriod(
  from: string | null,
  to: string | null,
  today?: string,
): { range: DateRange; error: RangeError | null } {
  const fallback = presetRange(REPORTING_LIMITS.defaultRangeDays, today);
  const range = { from: from || fallback.from, to: to || fallback.to };
  return { range, error: validateRange(range) };
}

export function periodErrorText(error: RangeError): string {
  return error === "tooLong" ? L.range.tooLong(REPORTING_LIMITS.maxRangeDays) : L.range[error];
}

/** Tham số query, bỏ ô trống. `basis` chỉ gửi cho `/summary` (danh sách và xuất file có basis trong đường dẫn). */
export function marginQuery(
  filter: MarginFilter,
  extra: { withBasis?: boolean; page?: number; size?: number } = {},
): URLSearchParams {
  const query = new URLSearchParams();
  if (extra.withBasis) query.set("basis", filter.basis);
  query.set("from", filter.from);
  query.set("to", filter.to);
  if (filter.salesUserId) query.set("salesUserId", filter.salesUserId);
  if (filter.customerId) query.set("customerId", filter.customerId);
  if (filter.printProductTypeId) query.set("printProductTypeId", filter.printProductTypeId);
  if (filter.zone) query.set("zone", filter.zone);
  if (filter.belowCostOnly) query.set("belowCostOnly", "true");
  if (extra.page !== undefined) query.set("page", String(Math.max(0, extra.page)));
  if (extra.size !== undefined) query.set("size", String(extra.size));
  return query;
}

/** Vùng giá thấp nhất mà các dòng hàng của dòng được bán (dòng thu lại không tính); không có dòng hàng → null. */
export function worstZone(row: Pick<MarginRow, "lines">): PriceZone | null {
  let worst = -1;
  for (const line of row.lines) {
    if (!line.reversal) worst = Math.max(worst, PRICE_ZONES.indexOf(line.zone));
  }
  return PRICE_ZONES[worst] ?? null;
}

/** "12,5%" / "-3,25%"; BE bỏ phần trăm khi vốn bằng 0 → "—". */
export function percentText(percent: number | null | undefined): string {
  return percent == null ? L.none : formatRatePercent(percent);
}

/** "Cộng 24,5% trên vốn" / "Lỗ 3% trên vốn"; undefined when the BE has no cost to measure against. */
export function onCostText(percent: number | null | undefined): string | undefined {
  return percent == null
    ? undefined
    : L.summary.onCost(percentText(Math.abs(percent)), percent < 0);
}

/** The report opened on these figures. */
export const marginReportHref = (filter: MarginFilter): string =>
  `${ADMIN_ROUTES.reports.margins}?${marginQuery(filter, { withBasis: true }).toString()}`;

/** Số âm (biên dưới giá vốn, dòng thu lại) hiện màu `danger` như các số âm khác của back-office — không phải lỗi. */
export function signedClass(value: number | null | undefined): string | undefined {
  return value != null && value < 0 ? "text-danger" : undefined;
}

/** Chứng từ của dòng: theo báo giá → báo giá; theo đơn → đơn (dòng chưa có đơn thì báo giá). */
export function rowTarget(
  row: MarginRow,
  basis: MarginReportBasis,
): { href: string; code: string } | null {
  if (basis === "ORDERS" && row.orderId)
    return { href: ADMIN_ROUTES.orders.detail(row.orderId), code: row.orderNumber ?? L.none };
  if (row.quoteId)
    return { href: ADMIN_ROUTES.quotes.detail(row.quoteId), code: row.quoteNumber ?? L.none };
  return null;
}

export interface FilterOption {
  value: string;
  label: string;
}

/** Thêm giá trị đang lọc khi danh sách chưa có (link cũ, kỳ khác) — không để màn bị lọc ngầm mà không chỗ bỏ. */
function withCurrent(options: FilterOption[], current: string | null): FilterOption[] {
  if (current && !options.some((o) => o.value === current))
    options.push({ value: current, label: L.none });
  return options;
}

/** Sale có số liệu trong kỳ (nhóm `bySales` của số tổng chưa lọc Sale / loại); bỏ nhóm "chưa gán". */
export function salesOptions(summary: MarginSummary | undefined, current: string | null) {
  const options = (summary?.bySales ?? []).flatMap((g) =>
    g.salesUserId ? [{ value: g.salesUserId, label: g.salesName ?? L.none }] : [],
  );
  return withCurrent(options, current);
}

/** Loại sản phẩm in có số liệu trong kỳ (nhóm `byProductType`). */
export function typeOptions(summary: MarginSummary | undefined, current: string | null) {
  const options = (summary?.byProductType ?? []).flatMap((g) =>
    g.printProductTypeId
      ? [
          {
            value: g.printProductTypeId,
            label: g.productTypeName ?? L.none,
          },
        ]
      : [],
  );
  return withCurrent(options, current);
}
