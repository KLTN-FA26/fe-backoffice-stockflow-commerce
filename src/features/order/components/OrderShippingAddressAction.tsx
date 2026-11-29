"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  CUSTOMER_ADDRESS_PERMISSIONS,
  ORDER_SHIPPING_ADDRESS_LABELS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { ADDRESS_CHANGE_LABELS as A } from "@/constants/labels-address-change";
import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth/components/Can";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { ADDRESS_CHANGE_ACTION, ADDRESS_CONSENT_CODES } from "../address-change-errors";
import {
  addressChangeFormSchema,
  emptyAddressChangeForm,
  toAddressChangeBody,
} from "../address-change-schemas";
import { useChangeShippingAddress } from "../mutations";
import { useSalesContract } from "../sales-contract-queries";

import { AddressChangeConsentFields } from "./contract/AddressChangeConsentFields";
import { AddressChangeDoneNotice } from "./contract/AddressChangeDoneNotice";
import { useOrderActionDialog } from "./useOrderActionDialog";

import type { Control } from "react-hook-form";
import type { AddressChangeFormOutput, AddressChangeFormValues } from "../address-change-schemas";
import type { Order } from "../types";

const L = ORDER_SHIPPING_ADDRESS_LABELS;
const FIELD_ID = "order-shipping-address";

type ActionOrder = Pick<Order, "orderId" | "orderNumber" | "customerId">;

/** Ô chọn địa chỉ giao trong sổ địa chỉ của khách (docs 14 §4.2 bước 9) — chỉ địa chỉ loại SHIPPING. */
function AddressChoice({
  customerId,
  control,
  error,
}: {
  customerId: string;
  control: Control<AddressChangeFormValues>;
  error: string | undefined;
}) {
  // UI-only — Backend phải re-check (@RequiresPermission customer-addresses:READ, CustomerAddressController)
  const canRead = useCan(CUSTOMER_ADDRESS_PERMISSIONS.read);
  const addresses = useCustomerAddressOptions(customerId, canRead);
  if (!canRead) return <p className="text-ink-secondary text-[0.8125rem]">{L.noAddressAccess}</p>;
  if (addresses.isPending)
    return <p className="text-ink-secondary text-[0.8125rem]">{L.loading}</p>;
  if (addresses.isError) return <p className="text-danger text-[0.8125rem]">{L.loadFailed}</p>;
  const shipping = addresses.data.filter((address) => address.type === "SHIPPING");
  if (shipping.length === 0) {
    return <p className="text-ink-secondary text-[0.8125rem]">{L.noAddress}</p>;
  }
  return (
    <FormField id={FIELD_ID} label={L.addressLabel} error={error}>
      <Controller
        control={control}
        name="shippingAddressId"
        render={({ field }) => (
          <Select name={field.name} value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={FIELD_ID} onBlur={field.onBlur} className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={L.addressPlaceholder} />
            </SelectTrigger>
            <TitledSelectContent title={L.addressLabel}>
              {shipping.map((address) => (
                <SelectItem key={address.addressId} value={address.addressId}>
                  {`${formatAddress(address)} · ${address.phone}${address.defaultAddress ? ` (${L.defaultMark})` : ""}`}
                </SelectItem>
              ))}
            </TitledSelectContent>
          </Select>
        )}
      />
    </FormField>
  );
}

/**
 * Sale đổi địa chỉ giao của đơn (docs 17 §4.7 bước 23-24, BR-16; 08 BR-04): chọn địa chỉ giao khác trong sổ địa chỉ của
 * khách. Hiện hay không do `canChangeShippingAddress` quyết (mã quyền + chưa dán nhãn + bước cho đổi). 409
 * ORDER_ADDRESS_LOCKED (vừa có thùng dán nhãn) → đóng, tải lại đơn, báo.
 * E-BO6 (HOP-DONG-API-2 §C3, QUYET-DINH C3): when the order's contract is signed, the change also needs a note, the
 * customer's consent and the agreed surcharge (`AddressChangeConsentFields`), and lands in the contract's appendix; a
 * DRAFT order keeps the plain form. UI-only — the BE re-checks the shape (400 ORDER_ADDRESS_CHANGE_*).
 */
export function OrderShippingAddressAction({ order }: { order: ActionOrder }) {
  const dialog = useOrderActionDialog(ADDRESS_CHANGE_ACTION);
  // Read only while the dialog is open: the signed / draft shape is decided when Sales start a change.
  const canReadContract = useCan(SALES_CONTRACT_PERMISSIONS.read);
  const contract = useSalesContract(order.orderId, canReadContract && dialog.open);
  const signed =
    !!contract.data && contract.data.status !== "CANCELLED" && !!contract.data.signedOn;
  // No contract read code: nothing to read, the BE answers with the consent codes if one is needed.
  const contractKnown = !canReadContract || contract.isSuccess;
  const [done, setDone] = useState(false);
  const { mutate, isPending } = useChangeShippingAddress({
    onSuccess: (_order, variables) => {
      dialog.hookOptions.onSuccess();
      setDone(
        variables.evidenceUploadId !== undefined || variables.evidenceMessageId !== undefined,
      );
    },
    onError: (error) => {
      dialog.hookOptions.onError(error);
      // Signed in between: reload the contract so the form shows the consent fields.
      if (
        error instanceof ApiError &&
        (ADDRESS_CONSENT_CODES as readonly string[]).includes(error.code)
      )
        void contract.refetch();
    },
  });
  const form = useForm<AddressChangeFormValues, unknown, AddressChangeFormOutput>({
    resolver: zodResolver(addressChangeFormSchema),
    defaultValues: emptyAddressChangeForm(false),
  });
  const chosen = useWatch({ control: form.control, name: "shippingAddressId" });
  if (!order.customerId) return null;
  const customerId = order.customerId;
  const submit = () => {
    // The shape follows the contract as read now (validated by the same schema, flag first).
    form.setValue("signed", signed);
    void form.handleSubmit((values) =>
      dialog.submit(mutate, { id: order.orderId, ...toAddressChangeBody(values) }),
    )();
  };
  return (
    <>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0 text-xs"
        onClick={() => {
          form.reset(emptyAddressChangeForm(false));
          setDone(false);
          dialog.show();
        }}
      >
        <MapPin className="size-3" /> {L.button}
      </Button>
      {done && <AddressChangeDoneNotice orderId={order.orderId} onDismiss={() => setDone(false)} />}
      <FormDialog open={dialog.open} onOpenChange={(open) => !open && !isPending && dialog.close()}>
        <FormDialogBody
          title={L.title}
          description={`${signed ? A.signedDescription : L.description} (${order.orderNumber})`}
          submitLabel={L.submit}
          canSubmit={chosen !== "" && contractKnown}
          isPending={isPending}
          error={dialog.error}
          onCancel={dialog.close}
          onSubmit={submit}
        >
          {canReadContract && contract.isPending && (
            <p role="status" className="text-ink-secondary text-[0.8125rem]">
              {A.contractLoading}
            </p>
          )}
          {contract.isError && (
            <Notice tone="danger">
              <span>
                {A.contractFailed}{" "}
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  onClick={() => void contract.refetch()}
                >
                  {A.retry}
                </Button>
              </span>
            </Notice>
          )}
          <AddressChoice
            customerId={customerId}
            control={form.control}
            error={form.formState.errors.shippingAddressId?.message}
          />
          {signed && <AddressChangeConsentFields orderId={order.orderId} form={form} />}
        </FormDialogBody>
      </FormDialog>
    </>
  );
}
