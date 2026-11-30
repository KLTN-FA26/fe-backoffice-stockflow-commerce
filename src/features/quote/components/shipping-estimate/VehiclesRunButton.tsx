"use client";

import { LoaderCircle, Truck } from "lucide-react";

import { QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { Button } from "@/components/ui/button";

/**
 * "Ước lượng số xe" (SE2): the one button of the quote form's estimate box and of the quote detail card, so both run the
 * planner the same way. The caller gates it on `sales-quote-shipping-estimates:CREATE`.
 */
export function VehiclesRunButton({
  disabled,
  pending,
  onClick,
}: {
  disabled: boolean;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled || pending}
      onClick={onClick}
    >
      {pending ? (
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Truck className="size-3.5" aria-hidden="true" />
      )}{" "}
      {pending ? L.vehicles.running : L.vehicles.button}
    </Button>
  );
}
