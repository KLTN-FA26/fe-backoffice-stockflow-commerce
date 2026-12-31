"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, CUSTOMER_ADDRESS_PERMISSIONS } from "@/constants";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";

import { formatDeliveryAddress } from "@/features/quote/delivery-selectors";
import { quoteErrorMessage } from "@/features/quote/errors";
import { useConvertQuote } from "@/features/quote/mutations";
import { displayTotals } from "@/features/quote/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { ConfirmFacts } from "@/components/shared/ConfirmDetails";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";

import { billingAddressOf, ConvertBillingAddress } from "./ConvertBillingAddress";
import { ConvertShippingAddress } from "./ConvertShippingAddress";

import type { Quote } from "@/features/quote/types";

const C = QUOTE_FORM_LABELS.convert;

/** What the order will hold, as the customer accepted it: how many products, how many cartons. */
function goodsOf(quote: Quote): string {
  const cartons = quote.lines.reduce(
    (sum, line) => sum + (line.acceptedCartons ?? line.cartons ?? 0),
    0,
  );
  return C.goodsCount(quote.lines.length, formatNumber(cartons));
}

/**
 * Making the order of an accepted quote: what it will hold, said once, label beside value; an address is a field only when
 * there is one to choose (R6, S03-2). VC-8: the quote's delivery address is fixed; a quote without one needs a shipping
 * address chosen by hand (no default).
 */
function ConvertForm({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  // UI-only — Backend phải re-check (`customer-addresses:READ` of CustomerAddressController).
  const canReadAddresses = useCan(CUSTOMER_ADDRESS_PERMISSIONS.read);
  const addresses = useCustomerAddressOptions(quote.customerId, canReadAddresses);
  const [shipping, setShipping] = useState("");
  const [billing, setBilling] = useState("");
  const [error, setError] = useState<string | null>(null);
  const convert = useConvertQuote();
  const router = useRouter();
  const ofType = (type: "SHIPPING" | "BILLING") =>
    (addresses.data ?? []).filter((address) => address.type === type);
  // One billing address not marked default: the BE would find no default to take, so send it by id.
  const billingAddresses = ofType("BILLING");
  const soleBillingId =
    billingAddresses.length === 1 && !billingAddresses[0]?.defaultAddress
      ? billingAddresses[0]?.addressId
      : undefined;
  const choosesBilling = billingAddresses.length > 1;
  const billedTo = billingAddressOf(billingAddresses, billing);
  const fixed = quote.deliveryAddress;
  const canSubmit = !!fixed || shipping !== "";
  const total = displayTotals(quote)?.total ?? null;

  return (
    <FormDialogBody
      title={C.title(quote.quoteNumber)}
      description={C.description}
      submitLabel={C.submit}
      canSubmit={canSubmit}
      isPending={convert.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => {
        setError(null);
        convert.mutate(
          {
            id: quote.id,
            version: quote.version,
            shippingAddressId: fixed ? undefined : shipping,
            billingAddressId: billing || soleBillingId,
          },
          {
            onSuccess: (saved) => {
              onClose();
              // Bấm lại trả cùng đơn (BE idempotent) → luôn sang khối Hợp đồng của đơn đó.
              if (saved.convertedOrder)
                router.push(ADMIN_ROUTES.orders.contract(saved.convertedOrder.orderId));
            },
            onError: (failure) => setError(quoteErrorMessage(failure)),
          },
        );
      }}
    >
      <ConfirmFacts
        facts={[
          [
            D.customer.title,
            <CustomerName
              key="customer"
              id={quote.customerId}
              name={quote.customerName}
              link={false}
            />,
          ],
          [C.goods, goodsOf(quote)],
          [
            QUOTE_FORM_LABELS.totals.total,
            total != null && (
              <span className="text-sm font-semibold">{formatMoney(total, "VND")}</span>
            ),
          ],
          [
            C.shippingLabel,
            fixed && (
              <>
                {formatDeliveryAddress(fixed)}
                <span className="text-ink-secondary block text-xs">{C.fixedNote}</span>
              </>
            ),
          ],
          [
            C.billingLabel,
            !choosesBilling && (billedTo ? formatAddress(billedTo) : C.defaultAddress),
          ],
        ]}
      />
      {!fixed && (
        <ConvertShippingAddress
          addresses={ofType("SHIPPING")}
          canRead={canReadAddresses}
          loading={canReadAddresses && addresses.isPending}
          failed={addresses.isError}
          value={shipping}
          onChange={setShipping}
        />
      )}
      {addresses.isError && <Notice tone="warning">{C.billingFallback}</Notice>}
      {choosesBilling && (
        <ConvertBillingAddress value={billing} onChange={setBilling} addresses={billingAddresses} />
      )}
    </FormDialogBody>
  );
}

export function ConvertQuoteDialog({
  quote,
  open,
  onOpenChange,
}: {
  quote: Quote;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && <ConvertForm quote={quote} onClose={() => onOpenChange(false)} />}
    </FormDialog>
  );
}
