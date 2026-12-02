"use client";

import { ASSISTANT_LIST_LABELS as L } from "@/constants/labels-assistant-lists";

import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import { safeAdminHref } from "../selectors";
import { AssistantLink } from "./AssistantLink";

import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";

/** Mã không bấm được: mono, màu chữ chính (màu link chỉ dành cho mã bấm được). */
const MONO_TEXT =
  "text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem] font-medium";

/** Mã chứng từ chính của dòng: link khi `href` của BE là trang back office (`safeAdminHref`), không thì chữ mono. */
export function CodeCell({ code, href }: { code: string; href: string | null | undefined }) {
  return (
    <AssistantLink href={href} className={safeAdminHref(href) ? CELL.code : MONO_TEXT}>
      {code}
    </AssistantLink>
  );
}

/** Chữ có thể vắng (`null` → "—"). */
export function OptionalText({
  value,
  mono = false,
}: {
  value: string | null | undefined;
  mono?: boolean;
}) {
  if (!value) return <EmptyCell />;
  return <span className={mono ? CELL.ref : CELL.name}>{value}</span>;
}

/**
 * Độ rộng tối đa của các ô tên trên hai trang danh sách trợ lý (vòng sửa 2): đo bằng CDP ở 1366×768 với tên dài nhất của
 * dữ liệu thật — 176px làm "Cần đôn đốc" thừa 60px, "Cần thu" thừa 51px. 112–128px để cột mặc định vừa khung, còn dư ≥ 25px
 * cho icon lọc / sắp xếp trên header. Tên đủ nằm ở `title`.
 */
export const NAME_WIDTH = {
  customer: "max-w-32",
  installment: "max-w-28",
  producer: "max-w-32",
} as const;

/**
 * Tên dài (khách hàng, nhà sản xuất, tên đợt): một dòng, cắt bằng "…", tên đủ ở `title` — để cột mặc định vừa 1366px
 * (data-table-mode-a) mà không mất chữ.
 */
export function TruncatedText({
  value,
  className = CELL.name,
  width = NAME_WIDTH.customer,
}: {
  value: string | null | undefined;
  className?: string;
  /** Độ rộng tối đa (class Tailwind). */
  width?: string;
}) {
  if (!value) return <EmptyCell />;
  return (
    <span title={value} className={`block truncate ${width} ${className}`}>
      {value}
    </span>
  );
}

/** Ô lọc chữ trên header cột (backoffice-erp-ui A5). */
export function textHeaderFilter(label: string, value: string, onChange: (next: string) => void) {
  return (
    <ColumnFilterButton
      label={label}
      value={value}
      placeholder={L.columnSearch(label)}
      onChange={onChange}
    />
  );
}

/** Ô lọc chọn nhiều trên header cột giá trị cố định. */
export function multiHeaderFilter(
  label: string,
  options: readonly HeaderFilterOption[],
  values: readonly string[],
  onToggle: (value: string) => void,
  onClear: () => void,
) {
  return (
    <HeaderMultiOptionFilter
      label={label}
      values={values}
      options={options}
      onToggle={onToggle}
      onClear={onClear}
      searchPlaceholder={L.optionSearch}
      emptyLabel={L.optionEmpty}
    />
  );
}
