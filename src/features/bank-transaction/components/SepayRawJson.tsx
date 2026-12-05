"use client";

import { useId, useState } from "react";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";

import { MoreToggle } from "@/components/shared/MoreToggle";

const L = BANK_TRANSACTION_LABELS.sepay;

/** JSON sống trong chuỗi: in thụt đầu dòng khi đọc được, không thì giữ nguyên chuỗi SePay gửi về. */
export function prettyRaw(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

/**
 * "Xem JSON gốc SePay gửi về": dữ liệu SePay nguyên văn, thu gọn mặc định (nội dung phụ — backoffice-erp-ui mục 15). BE chưa
 * gửi `raw` (máy chủ cũ) thì không vẽ gì.
 */
export function SepayRawJson({ raw }: { raw: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  if (!raw) return null;
  return (
    <section aria-label={L.rawLabel} className="space-y-2">
      <MoreToggle
        label={L.rawToggle}
        openLabel={L.rawClose}
        open={open}
        onOpenChange={setOpen}
        controls={regionId}
      />
      {open && (
        <pre
          id={regionId}
          className="border-border-default bg-bg-subtle text-ink-primary max-h-96 overflow-auto rounded-[var(--r-md)] border p-3 font-mono text-xs break-words whitespace-pre-wrap"
        >
          {prettyRaw(raw)}
        </pre>
      )}
    </section>
  );
}
