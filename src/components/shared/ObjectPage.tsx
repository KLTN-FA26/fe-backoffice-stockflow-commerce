import { cn } from "cn";

import { StatusDot } from "@/components/shared/StatusDot";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "./fact-classes";

import type { ReactNode } from "react";

export { LifecycleSteps } from "./LifecycleSteps";

/**
 * Khung bố cục object page ERP dùng chung cho mọi trang chi tiết back-office (backoffice-erp-ui B10–B11), theo mẫu trang
 * chi tiết sản phẩm (`ProductObjectHeader`, `ProductOverviewPanel`). Chỉ bố cục — không nghiệp vụ.
 */

/** UUID dài → `01a2133f…098a`; bản đầy đủ đặt ở `title`. */
export function shortId(id: string): string {
  return id.length > 13 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

function isToneStatus(value: unknown): value is { tone: string; label: string } {
  return typeof value === "object" && value !== null && "tone" in value && "label" in value;
}

/**
 * Đầu trang: tên lớn font display, dòng dưới là trạng thái, mã phụ mono rút gọn (đầy đủ ở `title`) và `meta`; việc chính bên
 * phải. Trạng thái luôn đứng ngay dưới tên, mọi trang như nhau.
 */
export function ObjectHeader({
  name,
  code,
  codeLabel,
  status,
  meta,
  actions,
}: {
  name: string;
  /**
   * Mã nghiệp vụ phụ dưới tên (vd mã giao dịch ngân hàng). KHÔNG truyền id kỹ thuật (UUID) — tên / số chứng từ ở
   * `name` đã định danh đối tượng (backoffice-erp-ui B17b).
   */
  code?: string;
  codeLabel?: string;
  /** Chấm trạng thái (domain `order`), hoặc truyền sẵn một node trạng thái riêng. */
  status: { tone: string; label: string } | ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const statusNode = isToneStatus(status) ? (
    <StatusDot domain="order" status={status.tone} label={status.label} size="sm" />
  ) : (
    status
  );
  return (
    <header className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 space-y-1.5">
        <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight break-words">
          {name}
        </h1>
        <div className="text-ink-secondary flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
          {statusNode}
          {code && (
            <span
              title={code}
              aria-label={`${codeLabel ?? ""} ${code}`.trim()}
              className="font-[family-name:var(--font-mono)]"
            >
              {shortId(code)}
            </span>
          )}
          {meta}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-col items-stretch gap-2 lg:items-end">{actions}</div>
      )}
    </header>
  );
}

/**
 * Khung hồ sơ: đầu khung (vòng đời + việc phụ bên phải) → lưới thông số 4 cột ngăn bằng vạch mảnh (viền 1px của từng
 * ô, `ProfileFact`) → phần cuối (mô tả / ghi chú). Hàng cuối thiếu ô thì phần còn lại là nền khung, không lộ ô xám.
 */
export function ProfileFrame({
  label,
  head,
  actions,
  footer,
  children,
}: {
  label: string;
  head?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="border-border-default bg-bg-surface mb-5 overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)"
    >
      {(head || actions) && (
        <div className="border-border-default flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          {head}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <dl className="grid grid-cols-2 gap-px md:grid-cols-4">{children}</dl>
      {footer && <div className="border-t border-(--table-line) px-4 py-3">{footer}</div>}
    </section>
  );
}

/**
 * Số ô cho ô cuối của khung hồ sơ (thường là địa chỉ) để hàng cuối đầy, không lộ ô xám: `before` ô một-cột đứng trước nó.
 */
export function fillRowSpan(before: number): 1 | 2 | 3 | 4 {
  const left = 4 - (before % 4);
  return left === 1 || left === 2 || left === 3 ? left : 4;
}

/**
 * Spans of `count` one-column facts so every row of the 4-column frame is full and no row holds a lone cell: the last
 * cells widen (r = count % 4 → 3: the last spans 2; 2: the last two span 2; 1: the last five read 1·1·2 | 2·2). A long
 * value (an address) goes on its own full row after them (`span={4}`).
 */
export function rowFillSpans(count: number): (1 | 2 | 3 | 4)[] {
  const spans: (1 | 2 | 3 | 4)[] = Array.from({ length: count }, () => 1);
  const rest = count % 4;
  if (count === 1) spans[0] = 4;
  else if (rest === 3) spans[count - 1] = 2;
  else if (rest === 2) spans.fill(2, count - 2);
  else if (rest === 1) spans.fill(2, count - 3).splice(count - 5, 2, 1, 1);
  return spans;
}

/**
 * Ô thông số của khung hồ sơ — viền ngoài 1px lấp khe `gap-px` thành đường ngăn. Nhãn 13px `ink-secondary`, giá trị
 * 14px (G1); giá trị dài xuống dòng, không cắt "…" (địa chỉ giao bị cắt mất nửa — GIAO-DIEN §2.1).
 */
export function ProfileFact({
  label,
  title,
  span = 1,
  children,
}: {
  label: string;
  title?: string;
  /** Số ô chiếm trên màn rộng (địa chỉ, ghi chú dài) — tính đủ khi đếm bội của 4; 4 = trọn hàng. */
  span?: 1 | 2 | 3 | 4;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "min-w-0 space-y-1 px-4 py-3 outline outline-(color:--table-line)",
        span === 2 && "md:col-span-2",
        span === 3 && "col-span-2 md:col-span-3",
        span === 4 && "col-span-2 md:col-span-4",
      )}
    >
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={FACT_VALUE_CLASS} title={title}>
        {children}
      </dd>
    </div>
  );
}

/**
 * Thông tin ngắn của trang có luồng trạng thái — một dải "nhãn trên / giá trị dưới" ngay dưới header, KHÔNG khung
 * card (backoffice-erp-ui B11c). Ô không có giá trị thì bỏ, không hiện "—". Thông tin dài / nhiều thì mới dùng
 * `ProfileFrame`.
 */
export function InlineFacts({
  label,
  facts,
  grid = false,
}: {
  label: string;
  facts: readonly (readonly [string, ReactNode])[];
  /** Xếp cột cố định (modal / khung hẹp) thay cho dải tự xuống dòng — các ô thẳng cột với nhau. */
  grid?: boolean;
}) {
  const shown = facts.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (shown.length === 0) return null;
  return (
    <dl
      aria-label={label}
      className={cn(
        "mb-5",
        grid ? "grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3" : "flex flex-wrap gap-x-8 gap-y-3",
      )}
    >
      {shown.map(([name, value]) => (
        <div key={name} className="min-w-0 space-y-0.5">
          <dt className={FACT_LABEL_CLASS}>{name}</dt>
          <dd className={FACT_VALUE_CLASS}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
