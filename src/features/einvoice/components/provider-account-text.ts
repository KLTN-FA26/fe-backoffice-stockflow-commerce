import { EINVOICE_SETTINGS_LABELS as L } from "@/constants/labels-einvoice";

import { accountSource } from "../selectors";

import type { EInvoiceProvider } from "../types";

/** An account configured on the server itself, and whether the server has everything it needs (BE `deploymentAccountReady`). */
export const deploymentText = (ready: boolean | null | undefined) =>
  ready === true
    ? L.deployment.ready
    : ready === false
      ? L.deployment.notReady
      : L.deployment.unknown;

/** Where a provider's account stands, in one line; one stored here says whether it has been typed in yet. */
export function providerAccountText(provider: EInvoiceProvider): string {
  const source = accountSource(provider);
  if (source === "none") return L.noAccountNeeded;
  if (source === "deployment") return deploymentText(provider.deploymentAccountReady);
  return provider.username ? `${L.account}: ${provider.username}` : L.notStored;
}
