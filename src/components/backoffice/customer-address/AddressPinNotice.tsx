"use client";

import { MapPin } from "lucide-react";

import { ADDRESS_PIN_LABELS as P, ADDRESS_SUGGESTION_LABELS } from "@/constants";
import { isAddressPinned } from "@/lib/references/customer-lookup";
import { Button } from "@/components/ui/button";

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";

/** The short pin mark of a book entry in an address picker (18 BR-13): "Đã ghim" / "Chưa ghim". */
export const pinTagOf = (address: Pick<CustomerAddressRef, "latitude" | "longitude">) =>
  isAddressPinned(address) ? P.pinned : P.unpinned;

/**
 * Under an address picker: the chosen address has no point, so the distance fee cannot be priced from it (BE
 * `NO_DESTINATION`) — say so with the neutral BR-13 status line, and offer to pin it at once (opens the address with its map). `onPin` absent (no
 * `customer-addresses:UPDATE`) → the notice alone. Nothing for a pinned or no address.
 */
export function AddressPinNotice({
  address,
  onPin,
}: {
  address: CustomerAddressRef | null | undefined;
  onPin?: (() => void) | undefined;
}) {
  if (!address || isAddressPinned(address)) return null;
  return (
    <p role="status" className="text-ink-secondary flex items-center gap-2 text-xs">
      <MapPin aria-hidden className="text-dot-warning size-3.5 shrink-0" />
      <span>{ADDRESS_SUGGESTION_LABELS.notLocated}</span>
      {onPin && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs"
          onClick={onPin}
        >
          {P.pinNow}
        </Button>
      )}
    </p>
  );
}
