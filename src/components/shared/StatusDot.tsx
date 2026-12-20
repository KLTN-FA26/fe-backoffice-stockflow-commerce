import { cn } from "cn";

import { statusLabelVi, toneOf } from "@/lib/status-map";

import type { StatusDomain, SemanticTone } from "@/lib/mock-data";

interface StatusDotProps {
  domain: StatusDomain;
  status: string;
  size?: "sm" | "md";
  withIcon?: boolean;
  className?: string;
  /** Nhãn riêng của module khi nhãn chung của status-map không sát nghĩa (tone vẫn theo status-map). */
  label?: string;
  /**
   * `pill`: chấm + chữ trên nền nhạt ~10 % của chính tone đó (design-tokens: badge = nền nhạt của status gốc), cho chỗ
   * cần tách trạng thái khỏi chữ xung quanh (header hội thoại, thẻ). Chữ vẫn `ink.primary` (≥ 4.5:1).
   */
  variant?: "plain" | "pill";
  /**
   * Thêm mã trạng thái vào chú thích khi rê chuột ("Từ chối — REJECTED"), mặc định có. Tắt khi `status` chỉ mượn một
   * khoá của status-map để lấy màu (trạng thái của module không có trong bảng): mã mượn không phải của đối tượng,
   * hiện ra là lộ chữ kỹ thuật lên giao diện.
   */
  codeInTitle?: boolean;
}

/** Nền nhạt của từng tone cho biến thể `pill` (neutral / muted dùng nền trung tính). */
const PILL_TONE_CLASSES: Record<SemanticTone, string> = {
  positive: "bg-positive/10",
  info: "bg-info/10",
  warning: "bg-warning/10",
  danger: "bg-danger/10",
  special: "bg-special/10",
  neutral: "bg-bg-muted",
  muted: "bg-bg-muted",
};

const DOT_TONE_CLASSES: Record<SemanticTone, string> = {
  danger: "bg-dot-danger",
  info: "bg-dot-info",
  muted: "bg-muted-tone",
  neutral: "bg-neutral",
  positive: "bg-dot-positive",
  special: "bg-dot-special",
  warning: "bg-dot-warning",
};

export function StatusDot({
  domain,
  status,
  size = "sm",
  className,
  label,
  variant = "plain",
  codeInTitle = true,
}: StatusDotProps) {
  const tone = toneOf(status);
  const labelVi = label ?? statusLabelVi(status, domain);
  const title = labelVi ? (codeInTitle ? `${labelVi} — ${status}` : labelVi) : status;

  return (
    <span
      className={cn(
        "text-ink-primary inline-flex items-center gap-2 leading-[1.4] font-medium whitespace-nowrap",
        size === "sm" ? "text-[0.8125rem]" : "text-[0.9375rem]",
        variant === "pill" && cn("rounded-full px-2 py-0.5", PILL_TONE_CLASSES[tone]),
        className,
      )}
      title={title}
    >
      <span
        className={cn(
          "shrink-0 rounded-full",
          size === "sm" ? "size-2.5" : "size-3",
          DOT_TONE_CLASSES[tone],
        )}
      />
      {labelVi ?? status}
    </span>
  );
}
