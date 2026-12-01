"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, CUSTOMER_ADDRESS_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { useCan } from "@/lib/auth/components/Can";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";
import { quoteErrorMessage } from "@/features/quote/errors";
import { useConvertQuote } from "@/features/quote/mutations";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormSelect } from "@/components/shared/FormSelect";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Notice } from "@/components/shared/Notice";

import { ConvertShippingAddress } from "./ConvertShippingAddress";

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import type { Quote } from "@/features/quote/types";

/** A select item has no empty value: stands for "" = the default billing address (the BE takes it). */
const DEFAULT_ADDRESS = "default";

/** Nhãn ngắn trong ô chọn: người nhận và nơi giao; địa chỉ đầy đủ viết ở dòng dưới ô (không bị cắt chữ). */
function shortAddress(address: CustomerAddressRef): string {
  return [
    address.recipientName,
    [address.wardName, address.provinceName].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" — ");
}

/** The billing address the order will get: the picked one, else the default (or the only one) the BE takes. */
function chosenAddress(
  addresses: readonly CustomerAddressRef[],
  value: string,
): CustomerAddressRef | undefined {
  if (value) return addresses.find((address) => address.addressId === value);
  return (
    addresses.find((address) => address.defaultAddress) ??
    (addresses.length === 1 ? addresses[0] : undefined)
  );
}

/**
 * Địa chỉ xuất hoá đơn của đơn (không đổi theo VC-8): "" = địa chỉ mặc định (BE tự lấy). Chỉ có một địa chỉ (hoặc chưa tải được sổ địa chỉ) thì không có gì
 * để chọn → hiện chữ, không hiện ô chọn (R6, S03-2).
 */
function AddressField({
  id,
  label,
  value,
  onChange,
  addresses,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  addresses: readonly CustomerAddressRef[];
}) {
  const fallback = addresses.find((address) => address.defaultAddress);
  const chosen = chosenAddress(addresses, value);
  if (addresses.length <= 1)
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-ink-secondary text-xs font-medium">{label}</span>
        <p className="text-ink-primary text-[0.8125rem]">
          {chosen ? formatAddress(chosen) : QUOTE_FORM_LABELS.convert.defaultAddress}
        </p>
      </div>
    );
  return (
    <FormField id={id} label={label} hint={chosen ? formatAddress(chosen) : undefined}>
      <FormSelect
        value={value || DEFAULT_ADDRESS}
        onValueChange={(next) => onChange(next === DEFAULT_ADDRESS ? "" : next)}
      >
        <SelectTrigger
          id={id}
          aria-describedby={chosen ? `${id}-hint` : undefined}
          className={FORM_SELECT_CLASS}
        >
          <SelectValue />
        </SelectTrigger>
        <TitledSelectContent title={label}>
          <SelectItem value={DEFAULT_ADDRESS}>
            {fallback
              ? `Mặc định — ${shortAddress(fallback)}`
              : QUOTE_FORM_LABELS.convert.defaultAddress}
          </SelectItem>
          {addresses
            .filter((address) => !address.defaultAddress)
            .map((address) => (
              <SelectItem key={address.addressId} value={address.addressId}>
                {shortAddress(address)}
              </SelectItem>
            ))}
        </TitledSelectContent>
      </FormSelect>
    </FormField>
  );
}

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
  const billingOnly = ofType("BILLING");
  const soleBillingId =
    billingOnly.length === 1 && !billingOnly[0]?.defaultAddress
      ? billingOnly[0]?.addressId
      : undefined;
  // VC-8: the quote's address is fixed; a quote without one needs a shipping address chosen by hand (no default).
  const fixed = quote.deliveryAddress;
  const canSubmit = !!fixed || shipping !== "";

  return (
    <FormDialogBody
      title={`Tạo đơn từ ${quote.quoteNumber}`}
      description="Tạo đơn Nháp từ báo giá đã chấp nhận. Đơn chưa giữ hàng; bước tiếp theo là lập hợp đồng."
      submitLabel="Tạo đơn"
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
      <ConvertShippingAddress
        fixed={fixed}
        addresses={ofType("SHIPPING")}
        canRead={canReadAddresses}
        loading={canReadAddresses && addresses.isPending}
        failed={addresses.isError}
        value={shipping}
        onChange={setShipping}
      />
      {addresses.isError && (
        <Notice tone="warning">{QUOTE_FORM_LABELS.convert.billingFallback}</Notice>
      )}
      <AddressField
        id="convert-billing"
        label={QUOTE_FORM_LABELS.convert.billingLabel}
        value={billing}
        onChange={setBilling}
        addresses={billingOnly}
      />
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
