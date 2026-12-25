"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Controller, useWatch } from "react-hook-form";

import { CUSTOMER_ADDRESS_PERMISSIONS, ORDER_SHIPPING_ADDRESS_LABELS } from "@/constants";
import { CUSTOMER_ADDRESS_DIALOG_LABELS } from "@/constants/labels-customer-address";
import { useCan } from "@/lib/auth/components/Can";
import {
  formatAddress,
  isAddressPinned,
  useCustomerAddressOptions,
} from "@/lib/references/customer-lookup";
import {
  AddressPinNotice,
  pinTagOf,
} from "@/components/backoffice/customer-address/AddressPinNotice";
import { CustomerAddressDialog } from "@/components/backoffice/customer-address/CustomerAddressDialog";
import { AddressLocationStatus } from "@/components/shared/AddressAutocomplete";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Button } from "@/components/ui/button";

import { isOrderAddress } from "../address-change-rules";

import type { Control } from "react-hook-form";
import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import { formatPhone } from "@/lib/format";
import type { AddressChangeFormValues } from "../address-change-schemas";
import type { OrderAddressFields } from "../address-change-rules";

const L = ORDER_SHIPPING_ADDRESS_LABELS;
const FIELD_ID = "order-shipping-address";

/**
 * Ô chọn địa chỉ giao trong sổ địa chỉ của khách (docs 14 §4.2 bước 9) — chỉ địa chỉ loại SHIPPING. Địa chỉ đơn đang có
 * được đánh dấu và không chọn được (review m2): đổi sang chính nó BE không ghi gì. Mỗi lựa chọn ghi đã ghim / chưa ghim
 * (18 BR-13; 17 BR-32 đơn lấy toạ độ của địa chỉ chọn); địa chỉ chọn mà chưa ghim → "Ghim ngay" mở hộp địa chỉ có bản đồ
 * (PUT). "Thêm địa chỉ mới" dùng cùng hộp đó (POST) rồi chọn luôn.
 */
export function OrderAddressChoice({
  customerId,
  current,
  control,
  error,
  onChoose,
}: {
  customerId: string;
  current: OrderAddressFields;
  control: Control<AddressChangeFormValues>;
  error: string | undefined;
  onChoose: (addressId: string) => void;
}) {
  // UI-only — Backend phải re-check (@RequiresPermission customer-addresses:READ / CREATE / UPDATE, CustomerAddressController)
  const canRead = useCan(CUSTOMER_ADDRESS_PERMISSIONS.read);
  const canCreate = useCan(CUSTOMER_ADDRESS_PERMISSIONS.create);
  const canUpdate = useCan(CUSTOMER_ADDRESS_PERMISSIONS.update);
  const addresses = useCustomerAddressOptions(customerId, canRead);
  const chosenId = useWatch({ control, name: "shippingAddressId" });
  /** The address dialog (map): closed, a new address, or the book entry to pin. */
  const [editing, setEditing] = useState<CustomerAddressRef | "new" | null>(null);
  if (!canRead) return <p className="text-ink-secondary text-[0.8125rem]">{L.noAddressAccess}</p>;
  if (addresses.isPending)
    return <p className="text-ink-secondary text-[0.8125rem]">{L.loading}</p>;
  if (addresses.isError) return <p className="text-danger text-[0.8125rem]">{L.loadFailed}</p>;
  const shipping = addresses.data.filter((address) => address.type === "SHIPPING");
  const chosen = shipping.find((address) => address.addressId === chosenId);
  const dialog = (
    <CustomerAddressDialog
      open={editing !== null}
      onOpenChange={(open) => !open && setEditing(null)}
      customerId={customerId}
      address={editing === "new" ? null : editing}
      onSaved={(address) => onChoose(address.addressId)}
    />
  );
  const add = canCreate && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="self-start"
      onClick={() => setEditing("new")}
    >
      <Plus className="size-3.5" aria-hidden="true" /> {CUSTOMER_ADDRESS_DIALOG_LABELS.add}
    </Button>
  );
  if (shipping.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-ink-secondary text-[0.8125rem]">{L.noAddress}</p>
        {add}
        {dialog}
      </div>
    );
  }
  return (
    <FormField id={FIELD_ID} label={L.addressLabel} error={error}>
      <div className="flex flex-col gap-1.5">
        <Controller
          control={control}
          name="shippingAddressId"
          render={({ field }) => (
            <Select name={field.name} value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={FIELD_ID} onBlur={field.onBlur} className={FORM_SELECT_CLASS}>
                <SelectValue placeholder={L.addressPlaceholder} />
              </SelectTrigger>
              <TitledSelectContent title={L.addressLabel}>
                {shipping.map((address) => {
                  const isCurrent = isOrderAddress(address, current);
                  const marks = [
                    pinTagOf(address),
                    ...(address.defaultAddress ? [L.defaultMark] : []),
                    ...(isCurrent ? [L.currentMark] : []),
                  ];
                  return (
                    <SelectItem
                      key={address.addressId}
                      value={address.addressId}
                      disabled={isCurrent}
                    >
                      {`${formatAddress(address)} · ${formatPhone(address.phone)} (${marks.join(", ")})`}
                    </SelectItem>
                  );
                })}
              </TitledSelectContent>
            </Select>
          )}
        />
        {/* 17 BR-32: the order takes the chosen address's point (or none); booking sends it (09 BR-29) */}
        {chosen && isAddressPinned(chosen) && <AddressLocationStatus located />}
        <AddressPinNotice
          address={chosen}
          onPin={canUpdate && chosen ? () => setEditing(chosen) : undefined}
        />
        {add}
      </div>
      {dialog}
    </FormField>
  );
}
