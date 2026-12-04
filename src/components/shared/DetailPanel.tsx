import { cn } from "cn";

import { SectionStep } from "./SectionProgress";

import type { ReactNode } from "react";

/**
 * Khung panel của trang chi tiết back-office (backoffice-erp-ui B12, kiểu ERP / AWS Console): thanh tiêu
 * đề — tên, số đếm, mô tả ngắn bên trái, nút thao tác bên phải — rồi thân. Mọi khối dữ liệu của trang
 * dùng chung khung này để đọc như một hệ thống, không phải các thẻ rời nhau. `flush`: thân không padding
 * (bảng, lưới ô kẻ). Không chứa nghiệp vụ.
 */
export function DetailPanel({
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
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)",
        className,
      )}
    >
      <header className="border-border-default flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {step !== undefined && <SectionStep step={step} />}
          <div className="min-w-0">
            <h2
              className={cn(
                "font-semibold",
                // A numbered form section (kế hoạch 2): larger, brand-tinted title so the eye stops at each part.
                step !== undefined ? "text-accent-text text-base" : "text-ink-primary text-sm",
              )}
            >
              {title}
              {/* A real space before the count: without it the heading reads "Dòng hàng1" (vòng kiểm 3 S8) */}
              {count !== undefined && (
                <>
                  {" "}
                  <span className="text-ink-tertiary ml-1 font-normal tabular-nums">{count}</span>
                </>
              )}
            </h2>
            {description && <p className="text-ink-secondary mt-0.5 text-xs">{description}</p>}
          </div>
          {progress}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className={flush ? undefined : "p-4"}>{children}</div>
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
  children,
}: {
  label: string;
  mono?: boolean;
  /** Giá trị nổi bật (tổng tiền): chữ lớn hơn một bậc, đậm. */
  strong?: boolean;
  /** Ô trải hết hàng của lưới (đoạn chữ dài: thoả thuận riêng, địa chỉ). */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", wide && "col-span-full")}>
      <dt className="text-ink-secondary text-[0.8125rem]">{label}</dt>
      <dd
        className={cn(
          "text-ink-primary text-sm font-medium break-words",
          mono && "font-[family-name:var(--font-mono)] font-normal tabular-nums",
          strong && "text-base font-semibold",
        )}
      >
        {children}
      </dd>
    </div>
  );
}
