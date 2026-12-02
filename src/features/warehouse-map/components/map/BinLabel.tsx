"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import { Code128 } from "@/components/shared/Code128";

import { statusText } from "./shape-utils";
import { locationTone, TONE_FILL } from "./tone";

const P = UI_LABELS.warehouseMap.panel;

/**
 * Tem vị trí trên màn hình — cùng nội dung nhãn in (docs 06 §4.3): QR + mã vị trí + Code 128 của `locationCode` (BR-10).
 * Chấm góc theo `effectiveStatus`; vị trí không dùng được thì tem mờ, mã gạch ngang. Quét thử được ngay trên màn hình.
 */
export function BinLabel({
  code,
  effectiveStatus,
  usable,
  href,
}: {
  code: string;
  effectiveStatus: string;
  usable: boolean;
  /** Có → cả tem bấm được, mở chi tiết vị trí (hàng, thùng đang nằm trong đó); mã tô xanh làm dấu hiệu. */
  href?: string;
}) {
  const codeClass = cn(
    "truncate pr-3 font-[family-name:var(--font-mono)] text-[0.75rem] leading-none font-semibold tracking-tight",
    !usable && "line-through",
  );
  return (
    <figure
      title={`${code} — ${statusText(effectiveStatus)} · ${usable ? P.usable : P.notUsable}`}
      className={cn(
        "border-border-default bg-bg-surface text-ink-primary relative m-0 flex min-w-0 items-center gap-2.5 rounded-[var(--r-sm)] border p-2 shadow-(--sh-sm) transition-colors",
        href &&
          "hover:border-border-strong hover:bg-bg-muted has-focus-visible:ring-brand/30 has-focus-visible:ring-2",
        !usable && "opacity-55",
      )}
    >
      <QRCodeSVG
        value={code}
        size={52}
        level="M"
        marginSize={0}
        fgColor="currentColor"
        bgColor="transparent"
        role="img"
        aria-label={P.binQr(code)}
        className="shrink-0"
      />
      <figcaption className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className={cn(codeClass, href && "text-accent-text")}>{code}</span>
        {/* Đệm của tem đã là vùng trắng → vạch bắt đầu thẳng mép trái với mã */}
        <Code128 value={code} height={22} quiet={0} label={P.binBarcode(code)} className="w-full" />
      </figcaption>
      {href && (
        // Link phủ cả tem: bấm chỗ nào cũng mở; QR / mã vạch vẫn giữ tên truy cập riêng
        <Link
          href={href}
          aria-label={P.openBin(code)}
          title={P.openBin(code)}
          className="absolute inset-0 z-10 rounded-[var(--r-sm)] outline-none"
        />
      )}
      <svg viewBox="0 0 8 8" className="absolute top-2 right-2 size-2" aria-hidden>
        <circle cx={4} cy={4} r={4} className={TONE_FILL[locationTone(effectiveStatus)]} />
      </svg>
    </figure>
  );
}
