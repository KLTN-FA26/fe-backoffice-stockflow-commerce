"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

const L = QUOTE_FORM_LABELS.staleNotice;

/**
 * The quote was saved by someone else while this form was open (WF-02 N2): the form's version is old, nothing of it is
 * saved; "Tải lại theo bản mới" reloads the form from the new version.
 */
export function QuoteStaleNotice({ onReload }: { onReload: () => void }) {
  return (
    <Notice tone="warning" live>
      <span>
        {L.text}{" "}
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onReload}>
          {L.reload}
        </Button>
      </span>
    </Notice>
  );
}
