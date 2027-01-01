import { cn } from "cn";

import { FACT_CODE_CLASS, FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "./fact-classes";
import { SectionStep } from "./SectionProgress";

import type { ReactNode } from "react";

/**
 * Khung panel của trang chi tiết back-office (backoffice-erp-ui B12, kiểu ERP / AWS Console): thanh tiêu
 * đề — tên, số đếm, mô tả ngắn bên trái, nút thao tác bên phải — rồi thân. Mọi khối dữ liệu của trang
 * dùng chung khung này để đọc như một hệ thống, không phải các thẻ rời nhau. `flush`: thân không padding
 * (bảng, lưới ô kẻ). Không có nội dung thì khối chỉ còn thanh tiêu đề (`description` nói vì sao trống). Không chứa
 * nghiệp vụ.
 */
export function DetailPanel({
  id,
  title,
  count,
  description,
  actions,
  flush = false,
  className,
  step,
  progress,
  children,
}: {
  /** Neo để nơi khác dẫn thẳng tới khối này (`#id`). */
  id?: string;
  title: string;
  /** Số thứ tự của phần trong một form nhiều phần (form báo giá) — vòng tròn trước tiêu đề. */
  step?: number;
  /** Trạng thái của phần: "✓ Xong" / "Còn thiếu n" (`SectionProgress`). */
  progress?: ReactNode;
  count?: number;
  description?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const hasBody = children !== undefined && children !== null && children !== false;
  return (
    <section
      id={id}
      aria-label={title}
      className={cn(
        id && "scroll-mt-4",
        "border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)",
        className,
      )}
    >
      <header
        className={cn(
          "flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5",
          hasBody && "border-border-default border-b",
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {step !== undefined && <SectionStep step={step} />}
          <div className="min-w-0">
            {/* The state belongs to the title, so it stands on the title's line and not halfway down to the description */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {/* One section-title pattern across pages: 14px/600 ink, the count as "Tên (n)"; the step number badge marks
                  a numbered form section. */}
              <h2 className="text-ink-primary text-sm font-semibold">
                {title}
                {/* A real space before the count, outside the span: the heading reads "Dòng hàng (1)", not "Dòng hàng(1)" */}
                {count !== undefined && (
                  <>
                    {" "}
                    <span className="text-ink-tertiary font-normal tabular-nums">{`(${count})`}</span>
                  </>
                )}
              </h2>
              {progress}
            </div>
            {description && <p className="text-ink-secondary mt-0.5 text-xs">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      {/* flush: khung panel đã bao bảng, nên `DataTable` bên trong bỏ khung riêng (không khung lồng khung, B14); ô ngoài
          cùng lấy lề của panel để cột đầu thẳng với tiêu đề */}
      {hasBody && (
        <div
          className={
            flush
              ? "*:data-[slot=data-table]:rounded-none *:data-[slot=data-table]:border-0 *:data-[slot=data-table]:shadow-none [&_[data-slot=data-table]_tr>*:first-child]:pl-4 [&_[data-slot=data-table]_tr>*:last-child]:pr-4"
              : "p-4"
          }
        >
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * Lưới thông số (nhãn nhỏ + giá trị) trong panel: khoảng cách thoáng, không kẻ vạch giữa các ô (như
 * form xem chi tiết của SAP Fiori) — đọc theo cột, không lộ ô trống khi số mục lẻ.
 */
export function FactGrid({ columns = 4, children }: { columns?: 2 | 3 | 4; children: ReactNode }) {
  const cols = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "sm:grid-cols-2 lg:grid-cols-4",
  }[columns];
  return <dl className={cn("grid grid-cols-1 gap-x-8 gap-y-4", cols)}>{children}</dl>;
}

/**
 * Nhóm thông số có tiêu đề nhỏ trong một panel ("Điều khoản", "Người ký"…): cùng lưới `FactGrid` nên các nhóm thẳng cột
 * với nhau; nhóm sau cách nhóm trước một vạch mảnh.
 */
export function FactGroup({
  title,
  columns = 4,
  children,
}: {
  title: string;
  columns?: 2 | 3 | 4;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="space-y-3 border-t border-(--table-line) pt-4 first:border-t-0 first:pt-0"
    >
      <h3 className="text-ink-secondary text-xs font-semibold">{title}</h3>
      <FactGrid columns={columns}>{children}</FactGrid>
    </section>
  );
}

export function Fact({
  label,
  mono = false,
  strong = false,
  wide = false,
  span = 1,
  children,
}: {
  label: string;
  /** Columns taken on the 4-column grid (`rowFillSpans`), so the last row is full and holds no lone cell. */
  span?: 1 | 2 | 3 | 4;
  /** Giá trị là một mã (đơn, SKU, biển số): phông mã. Số tiền, số lượng, ngày thì không. */
  mono?: boolean;
  /** Giá trị nổi bật (tổng tiền): chữ lớn hơn một bậc, đậm. */
  strong?: boolean;
  /** Ô trải hết hàng của lưới (đoạn chữ dài: thoả thuận riêng, địa chỉ). */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "min-w-0 space-y-1",
        wide && "col-span-full",
        span === 2 && "lg:col-span-2",
        span === 3 && "sm:col-span-2 lg:col-span-3",
        span === 4 && "col-span-full",
      )}
    >
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd
        className={cn(
          FACT_VALUE_CLASS,
          mono && FACT_CODE_CLASS,
          strong && "text-base font-semibold",
        )}
      >
        {children}
      </dd>
    </div>
  );
}
