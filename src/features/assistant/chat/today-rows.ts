/**
 * Dòng của thẻ "Hôm nay" thành danh sách gọn vừa drawer (vòng sửa 1, mục 2; backoffice-erp-ui B17): không bảng cuộn
 * ngang, không giá trị thô. Hàm thuần.
 *
 * - Mã chứng từ (`orderNumber`, `receiptNumber`) là tiêu đề dòng; mã đơn thành link `/admin/orders?q=` (`codeHref`).
 * - Tiền (`total`, `amount`…) qua `formatMoney` với `currency` của chính dòng; cột `currency` không hiện riêng.
 * - Ngày ISO (kể cả có offset `+07:00`) qua `formatDateTime`; ngày `yyyy-MM-dd` qua `formatDate`.
 * - Mã enum: lý do giữ → `ORDER_HOLD_REASON_LABELS`; trạng thái đơn → `REPORT_ORDER_STATUS_TO_FE` + `statusLabelVi`
 *   (nhãn dùng chung của màn đơn hàng). Mã lạ → chữ hoá ("SOME_CODE" → "Some code"), không hiện nguyên mã.
 * - Cột `id` / `…Id` (UUID) bị bỏ như bảng câu trả lời.
 */
import { ORDER_HOLD_REASON_LABELS } from "@/constants";
import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { statusLabelVi } from "@/lib/status-map";

import { codeHref } from "./answer-codes";
import { columnLabel, humanizeKey, visibleColumns } from "./answer-labels";

import type { AnswerTable } from "../types";

type Row = AnswerTable["rows"][number];

const TITLE_COLUMNS = ["orderNumber", "receiptNumber", "productionOrderCode", "lpn"] as const;
const MONEY_COLUMNS: ReadonlySet<string> = new Set(["total", "amount", "amountDue", "totalAmount"]);
const CURRENCY_COLUMN = "currency";
const HOLD_REASON_COLUMNS: ReadonlySet<string> = new Set(["hold.reason", "holdReason"]);
const ORDER_STATUS_COLUMNS: ReadonlySet<string> = new Set(["status", "hold.statusBeforeHold"]);
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ENUM_CODE = /^[A-Z][A-Z0-9_]*$/;
const DEFAULT_CURRENCY = "VND";

const HOLD_REASONS: Readonly<Record<string, string>> = ORDER_HOLD_REASON_LABELS;
const ORDER_STATUS_TO_FE: Readonly<Record<string, string>> = REPORT_ORDER_STATUS_TO_FE;

export interface TodayField {
  key: string;
  label: string;
  text: string;
}

export interface TodayRowView {
  /** Mã chứng từ của dòng; `href` chỉ khi FE có màn mở được theo mã. */
  title: { text: string; href: string | null } | null;
  /** Số tiền chính của dòng (đã định dạng theo `currency` của dòng). */
  money: string | null;
  fields: TodayField[];
}

function enumLabel(column: string, value: string): string {
  if (HOLD_REASON_COLUMNS.has(column) && HOLD_REASONS[value]) return HOLD_REASONS[value];
  if (ORDER_STATUS_COLUMNS.has(column)) {
    const fe = ORDER_STATUS_TO_FE[value];
    const label = fe ? statusLabelVi(fe, "order") : undefined;
    if (label) return label;
  }
  return ENUM_CODE.test(value) ? humanizeKey(value.toLowerCase().replace(/_/g, " ")) : value;
}

function fieldText(column: string, value: Row[string]): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  if (ISO_DATE_TIME.test(value)) return formatDateTime(value);
  if (ISO_DATE.test(value)) return formatDate(value);
  return enumLabel(column, value);
}

export function todayRowView(row: Row, columns: readonly string[]): TodayRowView {
  const shown = visibleColumns(columns).filter((column) => column !== CURRENCY_COLUMN);
  const titleColumn = TITLE_COLUMNS.find(
    (column) => shown.includes(column) && typeof row[column] === "string",
  );
  const titleValue = titleColumn ? String(row[titleColumn]) : null;
  const currencyValue = row[CURRENCY_COLUMN];
  const currency =
    typeof currencyValue === "string" && currencyValue ? currencyValue : DEFAULT_CURRENCY;
  const moneyColumn = shown.find(
    (column) => MONEY_COLUMNS.has(column) && typeof row[column] === "number",
  );
  const moneyValue = moneyColumn ? row[moneyColumn] : null;
  const fields = shown
    .filter((column) => column !== titleColumn && column !== moneyColumn)
    .flatMap((column) => {
      const text = fieldText(column, row[column]);
      return text === null ? [] : [{ key: column, label: columnLabel(column), text }];
    });
  return {
    title: titleValue ? { text: titleValue, href: codeHref(titleValue) } : null,
    money: typeof moneyValue === "number" ? formatMoney(moneyValue, currency) : null,
    fields,
  };
}
