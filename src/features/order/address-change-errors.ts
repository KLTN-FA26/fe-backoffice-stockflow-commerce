/**
 * Address change — errors → Vietnamese (HOP-DONG-API-2 §B1.2, §C3). The two consent codes are new; everything else
 * (ORDER_ADDRESS_LOCKED, ADDRESS_NOT_FOUND, VALIDATION_FAILED, the common codes) keeps the order action's wording
 * (`orderActionErrorView(…, "shippingAddress")`).
 */

import { ADDRESS_CHANGE_LABELS as L } from "@/constants/labels-address-change";
import { ApiError } from "@/lib/api/error";

import { evidenceUploadErrorMessage } from "./delivery-window-errors";
import { ORDER_STALE_ERROR_CODES, orderActionErrorView } from "./errors";

import type { CustomOrderAction } from "./components/useOrderActionDialog";
import type { OrderErrorView } from "./errors";

/** 400s that mean the contract got signed since the dialog read it: the form must switch to the consent shape. */
export const ADDRESS_CONSENT_CODES = [
  "ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED",
  "ORDER_ADDRESS_CHANGE_SURCHARGE_REQUIRED",
] as const;

type ConsentCode = (typeof ADDRESS_CONSENT_CODES)[number];
const isConsentCode = (code: string): code is ConsentCode =>
  (ADDRESS_CONSENT_CODES as readonly string[]).includes(code);

export function addressChangeErrorView(error: ApiError): OrderErrorView {
  if (isConsentCode(error.code)) {
    const base = orderActionErrorView(error, "shippingAddress");
    return { ...base, detail: L.errors[error.code] };
  }
  return orderActionErrorView(error, "shippingAddress");
}

/** For `useOrderActionDialog`: same stale codes as the other order actions (ORDER_ADDRESS_LOCKED closes and reloads). */
export const ADDRESS_CHANGE_ACTION: CustomOrderAction = {
  toView: addressChangeErrorView,
  staleCodes: ORDER_STALE_ERROR_CODES,
};

/**
 * Evidence upload (AC1) errors: the window evidence wording, except a slot refused because the order can no longer
 * change its address (409 ORDER_ADDRESS_LOCKED, 404) — that wording speaks of a delivery batch.
 */
export function addressEvidenceUploadErrorMessage(error: unknown): string {
  if (
    error instanceof ApiError &&
    ["ORDER_ADDRESS_LOCKED", "NOT_FOUND", "CONFLICT"].includes(error.code)
  )
    return L.evidence.orderGone;
  return evidenceUploadErrorMessage(error);
}
