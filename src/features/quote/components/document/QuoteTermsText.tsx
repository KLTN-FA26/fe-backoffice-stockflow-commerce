import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";

/** A quote's own terms, as the customer reads them on the PDF. */
export function QuoteTermsText({ terms }: { terms: string }) {
  return (
    <section aria-label={D.terms.label}>
      <h3 className="text-ink-secondary text-[0.8125rem] font-normal">{D.terms.label}</h3>
      <p className="text-ink-primary mt-0.5 max-w-[68ch] text-sm break-words whitespace-pre-line">
        {terms}
      </p>
    </section>
  );
}
