"use client";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_COLOURS, SAMPLE_INK_LABELS } from "@/constants";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

import type { ComposerState } from "./useSampleComposer";

/** Bốn màu của mẫu; mọi hình và chữ tô theo bốn màu này. */
export function SampleColours({ composer }: { composer: ComposerState }) {
  const { doc, change, problems } = composer;
  return (
    <DetailPanel title={S.colours} description={S.coloursHint}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SAMPLE_COLOURS.map((role) => {
          const error = role === "B" ? problems["colours.B"] : undefined;
          return (
            <div key={role} className="min-w-0 space-y-1">
              <label className="has-focus-visible:ring-brand/30 relative flex cursor-pointer items-center gap-2 rounded-(--field-radius) has-focus-visible:ring-2">
                <span
                  aria-hidden
                  className="border-border-strong size-9 shrink-0 rounded-(--field-radius) border"
                  style={{ backgroundColor: doc.colours[role] }}
                />
                <span className="min-w-0">
                  <span className={FIELD_LABEL_CLASS}>{SAMPLE_INK_LABELS[role]}</span>
                  <span className="text-ink-primary block font-mono text-xs tabular-nums">
                    {doc.colours[role]}
                  </span>
                </span>
                <input
                  type="color"
                  aria-label={SAMPLE_INK_LABELS[role]}
                  aria-invalid={error ? true : undefined}
                  value={doc.colours[role].toLowerCase()}
                  onChange={(event) =>
                    change(({ colours }) => ({
                      colours: { ...colours, [role]: event.target.value.toUpperCase() },
                    }))
                  }
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
              </label>
              {error && (
                <p role="alert" className="text-danger text-xs">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </DetailPanel>
  );
}
