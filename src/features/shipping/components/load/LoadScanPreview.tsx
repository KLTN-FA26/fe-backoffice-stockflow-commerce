"use client";

import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { usePreviewLoadScan } from "@/features/shipping/handover-docs-mutations";
import { scanPreviewInputSchema } from "@/features/shipping/input-schemas";
import { scanPreviewLine } from "@/features/shipping/scan-preview";
import { Button } from "@/components/ui/button";

import { fieldClass } from "../primitives";

import type { Load } from "@/features/shipping/types";
import type { ScanPreviewLine } from "@/features/shipping/scan-preview";

const S = UI_LABELS.shipping.pack.scanPreview;
const TONE: Record<ScanPreviewLine["tone"], string> = {
  ok: "text-positive-ink",
  warn: "text-warning-ink",
  neutral: "text-ink-secondary",
};

/**
 * "Thử quét" trên chuyến (SPEC 04/12/2026 §6.2): quét hoặc gõ một mã để biết nó là gì — nhãn / LPN, thùng, đơn, mới nhất hay
 * nhãn cũ, thuộc xe này hay xe khác. KHÔNG ghi gì (BE `GET scan-preview`, không khoá, không nhật ký): không có kết quả "lên
 * xe", không có bảng kiện đã quét. Cần `fulfillment-shipments:READ` — cùng quyền xem chuyến.
 */
export function LoadScanPreview({ load }: { load: Load }) {
  const [code, setCode] = useState("");
  const [line, setLine] = useState<ScanPreviewLine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = usePreviewLoadScan();

  const submit = () => {
    const parsed = scanPreviewInputSchema.safeParse({ code });
    if (!parsed.success) {
      setLine(null);
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    preview.mutate(
      { loadId: load.loadId, code: parsed.data.code },
      {
        onSuccess: (result) => {
          setLine(scanPreviewLine(result));
          setCode("");
        },
        onError: (failure) => {
          setLine(null);
          setError(shippingErrorMessage(failure));
        },
      },
    );
  };

  return (
    <section
      aria-label={S.title}
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]"
    >
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{S.title}</h2>
        <input
          type="text"
          aria-label={S.title}
          placeholder={S.placeholder}
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className={`${fieldClass(!!error)} max-w-72 flex-1`}
        />
        <Button type="submit" size="sm" variant="outline" disabled={preview.isPending}>
          {S.submit}
        </Button>
        {line && (
          <p role="status" className={`text-[0.8125rem] font-medium ${TONE[line.tone]}`}>
            {line.text}
          </p>
        )}
        {error && (
          <p role="alert" className="text-danger text-[0.8125rem]">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
