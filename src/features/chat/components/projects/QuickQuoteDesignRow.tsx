"use client";

import { Image as ImageIcon } from "lucide-react";
import { useState } from "react";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { safeHttpUrl } from "@/lib/api/signed-url";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import type { UseFormRegisterReturn } from "react-hook-form";

const FRAME =
  "border-border-default bg-bg-subtle flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[var(--r-md)] border";

/**
 * One approved design of the quick quote: its preview (what is being quoted), name, the customer's SKU and the
 * carton count. The preview is the BE's signed link — a plain `<img>`, like `SignedFilePreview`.
 */
export function QuickQuoteDesignRow({
  design,
  field,
}: {
  design: { id: string; name: string; customerSku: string | null; previewUrl?: string | null };
  field: UseFormRegisterReturn;
}) {
  const inputId = `quick-quote-${design.id}`;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <DesignPreview
        key={design.previewUrl ?? ""}
        url={design.previewUrl ?? null}
        name={design.name}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ink-primary truncate text-[0.8125rem] font-semibold">
          {design.name}
        </span>
        <span className="text-ink-tertiary truncate font-mono text-xs">{design.customerSku}</span>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <label htmlFor={inputId} className={FIELD_LABEL_CLASS}>
          {L.cartons}
        </label>
        <Input
          id={inputId}
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="0"
          aria-label={`${L.cartons} · ${design.name}`}
          className={`${FORM_INPUT_CLASS} w-28 text-right tabular-nums`}
          {...field}
        />
      </div>
    </li>
  );
}

function DesignPreview({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  const safe = url ? safeHttpUrl(url) : null;
  if (!safe || broken)
    return (
      <div className={FRAME} role="img" aria-label={`${name} — ${L.noPreview}`}>
        <ImageIcon aria-hidden className="text-ink-tertiary size-5" />
      </div>
    );
  return (
    <div className={FRAME}>
      {/* Signed storage domains vary; these URLs bypass the Next image optimizer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={safe}
        alt={name}
        className="size-full object-contain"
        onError={() => setBroken(true)}
      />
    </div>
  );
}
