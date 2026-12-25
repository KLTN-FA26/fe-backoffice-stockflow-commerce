import type { ReactNode } from "react";

/** Lỗi inline dưới ô — `id` để ô nhập trỏ `aria-describedby` tới. */
export function FieldError({ id, children }: { id?: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-danger mt-1 text-xs">
      {children}
    </p>
  );
}

/** Ô thông tin nhỏ (nhãn + giá trị), `mono` cho mã / số. */
export function InfoItem({
  label,
  value,
  mono,
  wrap,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  /** Chữ dài (ghi chú) xuống dòng đủ ý thay vì bị cắt "…". */
  wrap?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="text-ink-tertiary text-xs">{label}</div>
      <div
        className={`text-ink-primary mt-0.5 text-[0.8125rem] font-medium ${wrap ? "break-words whitespace-pre-line" : "truncate"} ${mono ? "font-[family-name:var(--font-mono)] tabular-nums" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

export const NUM = "font-[family-name:var(--font-mono)] tabular-nums text-right";
