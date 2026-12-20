import { cn } from "cn";

import { StatusDot } from "@/components/shared/StatusDot";

import type { ReactNode } from "react";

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

/** Đầu trang: tên lớn font display, mã mono rút gọn (đầy đủ ở `title`), trạng thái; việc chính bên phải. */
export function ObjectHeader({
  name,
  code,
  codeLabel,
  status,
  meta,
  actions,
  statusInline = false,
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
  /** Trạng thái nằm cùng hàng với tên (tên ngắn như số chứng từ); dòng dưới chỉ còn mã + `meta`. */
  statusInline?: boolean;
}) {
  const statusNode = isToneStatus(status) ? (
    <StatusDot domain="order" status={status.tone} label={status.label} size="sm" />
  ) : (
    status
  );
  const title = (
    <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight break-words">
      {name}
    </h1>
  );
  const subline = code || meta || !statusInline;
  return (
    // Header một dòng (không dòng phụ) → nút canh giữa theo tên; có dòng phụ thì canh đầu
    <header
      className={cn(
        "mb-5 flex flex-col gap-4 lg:flex-row lg:justify-between",
        subline ? "lg:items-start" : "lg:items-center",
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {statusInline ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {title}
            {statusNode}
          </div>
        ) : (
          title
        )}
        {subline && (
          <div className="text-ink-secondary flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
            {code && (
              <span
                title={code}
                aria-label={`${codeLabel ?? ""} ${code}`.trim()}
                className="text-accent-text font-[family-name:var(--font-mono)] font-medium"
              >
                {shortId(code)}
              </span>
            )}
            {!statusInline && statusNode}
            {meta}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-col items-stretch gap-2 lg:items-end">{actions}</div>
      )}
    </header>
  );
}

const END_DOT = { danger: "bg-danger", muted: "bg-muted-tone" } as const;

/** Vòng đời nằm ngang ở đầu khung hồ sơ: bước đã qua xanh, bước hiện tại nổi, bước sau mờ. */
export function LifecycleSteps({
  label,
  steps,
  current,
  notes,
  alerts,
  endTone,
}: {
  label: string;
  steps: readonly string[];
  /** Kết cục xấu của bước cuối (vd Từ chối → `danger`, Đã rút / Đã huỷ → `muted`): chấm và vạch dẫn tới nó đổi màu
   *  thay cho xanh "đã qua". */
  endTone?: "danger" | "muted";
  /** Chỉ số bước hiện tại; bằng `steps.length` = đã qua hết. */
  current: number;
  /** Ghi chú nhỏ cạnh từng bước (vd mốc thời gian), cùng thứ tự với `steps`. */
  notes?: readonly (string | null | undefined)[];
  /** Ghi chú chữ đỏ dưới một bước (chỉ số bước → chữ), vd "Giao hàng lại" — trang quyết định nội dung, component không
   *  biết nghiệp vụ. */
  alerts?: Readonly<Record<number, string>>;
}) {
  return (
    <ol aria-label={label} className="flex min-w-0 flex-wrap items-center gap-y-2">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const toned = endTone && done && index === steps.length - 1;
        return (
          <li key={step} aria-current={active ? "step" : undefined} className="flex items-center">
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  active
                    ? "bg-accent ring-accent/25 ring-4"
                    : toned
                      ? END_DOT[endTone]
                      : done
                        ? "bg-positive"
                        : "bg-bg-muted ring-border-strong ring-1",
                )}
              />
              <span className="flex flex-col">
                <span
                  className={cn(
                    "text-[0.8125rem] whitespace-nowrap",
                    active
                      ? "text-ink-primary font-semibold"
                      : done
                        ? "text-ink-secondary"
                        : "text-ink-tertiary",
                  )}
                >
                  {step}
                </span>
                {alerts?.[index] && (
                  <span className="text-danger text-xs leading-tight font-medium whitespace-nowrap">
                    {alerts[index]}
                  </span>
                )}
              </span>
              {notes?.[index] && (
                <span className="text-ink-tertiary text-xs whitespace-nowrap tabular-nums">
                  {notes[index]}
                </span>
              )}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "mx-3 h-px w-8 shrink-0",
                  endTone && index + 1 === steps.length - 1 && current >= steps.length
                    ? END_DOT[endTone]
                    : index + 1 <= current
                      ? "bg-positive"
                      : "bg-border-default",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Khung hồ sơ: đầu khung (vòng đời + việc phụ bên phải) → lưới thông số 4 cột ngăn bằng vạch mảnh (`gap-px` trên nền
 * `--table-line`) → phần cuối (mô tả / ghi chú). Số ô nên là bội của 4 để không lộ ô trống.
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
      <dl className="grid grid-cols-2 gap-px bg-(--table-line) md:grid-cols-4">{children}</dl>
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
 * Ô thông số của khung hồ sơ — nền surface để vạch `gap-px` hiện thành đường ngăn. Nhãn 13px `ink-secondary`, giá trị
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
        "bg-bg-surface min-w-0 space-y-1 px-4 py-3",
        span === 2 && "md:col-span-2",
        span === 3 && "col-span-2 md:col-span-3",
        span === 4 && "col-span-2 md:col-span-4",
      )}
    >
      <dt className="text-ink-secondary text-[0.8125rem]">{label}</dt>
      <dd className="text-ink-primary text-sm font-medium break-words" title={title}>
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
          <dt className="text-ink-tertiary text-xs">{name}</dt>
          <dd className="text-ink-primary text-sm font-medium break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
