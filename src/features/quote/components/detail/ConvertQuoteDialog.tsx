"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, CUSTOMER_PERMISSIONS } from "@/constants";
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

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import type { Quote } from "@/features/quote/types";

/** A select item has no empty value: stands for "" = the default address (the BE takes it). */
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

/** The address the order will get: the picked one, else the default (or the only one) the BE takes. */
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
 * Địa chỉ của đơn: "" = địa chỉ mặc định (BE tự lấy). Chỉ có một địa chỉ (hoặc chưa tải được sổ địa chỉ) thì không có gì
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
  const canReadAddresses = useCan(CUSTOMER_PERMISSIONS.read);
  const addresses = useCustomerAddressOptions(quote.customerId, canReadAddresses);
  const [shipping, setShipping] = useState("");
  const [billing, setBilling] = useState("");
  const [error, setError] = useState<string | null>(null);
  const convert = useConvertQuote();
  const router = useRouter();
  const ofType = (type: "SHIPPING" | "BILLING") =>
    (addresses.data ?? []).filter((address) => address.type === type);
  // One address of the type and it is not marked default: the BE would find no default to take, so send it by id.
  const soleAddressId = (type: "SHIPPING" | "BILLING") => {
    const only = ofType(type);
    return only.length === 1 && !only[0]?.defaultAddress ? only[0]?.addressId : undefined;
  };
  const shippingAddress = chosenAddress(ofType("SHIPPING"), shipping);
  // E-BO4 (HOP-DONG-API-2 §C1): the quote's shipping fee is priced for its delivery province; another province is only a
  // warning — the BE never refuses a conversion for it. No code on either side → nothing to compare, no warning.
  const provinceDiffers =
    !!quote.deliveryProvinceCode &&
    !!shippingAddress?.provinceCode &&
    shippingAddress.provinceCode !== quote.deliveryProvinceCode;

  return (
    <FormDialogBody
      title={`Tạo đơn từ ${quote.quoteNumber}`}
      description="Tạo đơn Nháp từ báo giá đã chấp nhận. Đơn chưa giữ hàng; bước tiếp theo là lập hợp đồng."
      submitLabel="Tạo đơn"
      canSubmit
      isPending={convert.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => {
        setError(null);
        convert.mutate(
          {
            id: quote.id,
            version: quote.version,
            shippingAddressId: shipping || soleAddressId("SHIPPING"),
            billingAddressId: billing || soleAddressId("BILLING"),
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
      {addresses.isError && (
        <Notice tone="warning">
          Không tải được sổ địa chỉ — đơn sẽ dùng địa chỉ mặc định của khách.
        </Notice>
      )}
      {provinceDiffers && (
        <Notice tone="warning">
          {QUOTE_FORM_LABELS.convert.provinceDiffers(
            quote.deliveryProvinceName ?? quote.deliveryProvinceCode ?? "",
          )}
        </Notice>
      )}
      <AddressField
        id="convert-shipping"
        label="Địa chỉ giao hàng"
        value={shipping}
        onChange={setShipping}
        addresses={ofType("SHIPPING")}
      />
      <AddressField
        id="convert-billing"
        label="Địa chỉ xuất hoá đơn"
        value={billing}
        onChange={setBilling}
        addresses={ofType("BILLING")}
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
