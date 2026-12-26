import type { EInvoiceStatusRead } from "@/constants/einvoice";
import type { EInvoiceAction } from "./lifecycle";

/** Everything the invoice's header can offer: the lifecycle's actions, with each file and the draft paper as one of its own. */
export type EInvoiceHeaderAction =
  Exclude<EInvoiceAction, "downloadFiles"> | "downloadPdf" | "downloadXml" | "agreementDraft";

/** The arrow's list, in this order: the draft, the files, the corrections, then what cannot be taken back (red, last). */
const ORDER: readonly EInvoiceHeaderAction[] = [
  ...(["issue", "reconcile", "reopen"] as const),
  ...(["revise", "refreshBuyer", "agreementDraft", "attachAgreement"] as const),
  ...(["downloadPdf", "downloadXml", "resendEmail"] as const),
  ...(["adjust", "replace", "reduceFailedDelivery"] as const),
  ...(["recordExternalReduction", "notifyError", "recordPortalResult"] as const),
  ...(["resubmit", "withdraw", "void", "voidUnsendable"] as const),
];

/** Sending twice makes two invoices, the others give the invoice up: never the button in front. */
const IRREVERSIBLE: readonly EInvoiceHeaderAction[] = [
  "resubmit",
  "withdraw",
  "void",
  "voidUnsendable",
];

export const isIrreversible = (action: EInvoiceHeaderAction) => IRREVERSIBLE.includes(action);

/** What the accountant opens an invoice of each state for. */
const MAIN: Partial<Record<EInvoiceStatusRead, EInvoiceHeaderAction>> = {
  DRAFT: "issue",
  SUBMITTING: "reconcile",
  REJECTED: "reopen",
  ISSUED: "downloadPdf",
  REPLACED: "downloadPdf",
};

/** These leave the invoice as it is; as the button in front they are outlined, a filled one says work is left. */
const LEAVES_IT_AS_IT_IS: readonly EInvoiceHeaderAction[] = [
  "downloadPdf",
  "downloadXml",
  "agreementDraft",
  "resendEmail",
];

/**
 * One button in front and the rest under its arrow (backoffice-erp-ui mục 24). The state names the button; where the
 * viewer may not do that one, the first they may do stands in, never one that cannot be taken back.
 */
export function einvoiceHeaderActions(
  status: EInvoiceStatusRead,
  allowed: readonly EInvoiceAction[],
  agreementDraft: boolean,
): {
  main: { action: EInvoiceHeaderAction; quiet: boolean } | null;
  others: EInvoiceHeaderAction[];
} {
  const offered = new Set<EInvoiceHeaderAction>(agreementDraft ? ["agreementDraft"] : []);
  for (const action of allowed) {
    if (action === "downloadFiles") offered.add("downloadPdf").add("downloadXml");
    else offered.add(action);
  }
  const ordered = ORDER.filter((action) => offered.has(action));
  const wanted = MAIN[status];
  const front =
    wanted && offered.has(wanted) ? wanted : ordered.find((action) => !isIrreversible(action));
  return {
    main: front ? { action: front, quiet: LEAVES_IT_AS_IT_IS.includes(front) } : null,
    others: ordered.filter((action) => action !== front),
  };
}
