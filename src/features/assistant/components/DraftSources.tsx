import { ASSISTANT_LABELS, DRAFT_SOURCE_LABELS } from "@/constants/labels-assistant";

import { labelOf } from "../selectors";
import { AssistantLink } from "./AssistantLink";

import type { DraftSource } from "../types";

const L = ASSISTANT_LABELS.draft;

/** Mã / số trợ lý viết mà không nguồn nào có: nền tông warning alpha thấp, chữ ink (không vàng — tương phản). */
export function UnverifiedCodes({ codes }: { codes: readonly string[] }) {
  if (codes.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-ink-primary text-[0.8125rem] font-medium">{L.unverified}</p>
      <p className="text-ink-secondary text-[0.75rem]">{L.unverifiedHint}</p>
      <ul className="flex flex-wrap gap-1" aria-label={L.unverified}>
        {codes.map((code) => (
          <li
            key={code}
            className="border-warning/30 bg-warning/10 text-ink-primary rounded-(--r-sm) border px-1.5 py-px font-[family-name:var(--font-mono)] text-[0.75rem] tabular-nums"
          >
            {code}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Nguồn của bản nháp: link tới màn của chứng từ khi `href` an toàn, còn lại chữ thường. */
export function DraftSources({ sources }: { sources: readonly DraftSource[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-ink-primary text-[0.8125rem] font-medium">{L.sources}</p>
      <ul className="space-y-0.5 text-[0.8125rem]" aria-label={L.sources}>
        {sources.map((source, index) => (
          <li key={`${source.kind ?? "x"}-${source.label}-${index}`} className="flex gap-2">
            <span className="text-ink-secondary shrink-0">
              {labelOf(DRAFT_SOURCE_LABELS, source.kind)}
            </span>
            <AssistantLink
              href={source.href}
              className="min-w-0 truncate font-[family-name:var(--font-mono)] tabular-nums"
            >
              {source.label}
            </AssistantLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
