import { DOCUMENT_LABELS } from "@/constants/labels-document";

const OWN_CODE_PREFIX = "KH";

/**
 * What the number a customer is known by really is (BE `CustomerSummary.code`): the tax code, or "KH" and eight characters
 * of the id for a customer filed before tax codes were kept. Every paper names it by the same rule, so one number does not
 * change its name from the quote to the order to the contract.
 */
export const customerCodeLabel = (code: string): string =>
  code.startsWith(OWN_CODE_PREFIX)
    ? DOCUMENT_LABELS.customer.code
    : DOCUMENT_LABELS.customer.taxCode;
