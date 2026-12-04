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
import { AddressLocationStatus } from "@/components/shared/AddressAutocomplete";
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
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { ADDRESS_CHANGE_ACTION, ADDRESS_CONSENT_CODES } from "../address-change-errors";
import { isOrderAddress, sameOrderAddress } from "../address-change-rules";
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
import type { OrderAddressFields } from "../address-change-rules";
import type { Order } from "../types";

const L = ORDER_SHIPPING_ADDRESS_LABELS;
const FIELD_ID = "order-shipping-address";

type ActionOrder = Pick<Order, "orderId" | "orderNumber" | "customerId"> & OrderAddressFields;

/** What the change came to: a new address (with the appendix when evidence was sent), or none at all. */
type ChangeOutcome = "changed" | "changedWithAppendix" | "unchanged" | null;

/**
 * Ô chọn địa chỉ giao trong sổ địa chỉ của khách (docs 14 §4.2 bước 9) — chỉ địa chỉ loại SHIPPING. Địa chỉ đơn đang có
 * được đánh dấu và không chọn được (review m2): đổi sang chính nó BE không ghi gì.
 */
function AddressChoice({
  customerId,
  current,
  control,
  error,
}: {
  customerId: string;
  current: OrderAddressFields;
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
          <>
            <Select name={field.name} value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={FIELD_ID} onBlur={field.onBlur} className={FORM_SELECT_CLASS}>
                <SelectValue placeholder={L.addressPlaceholder} />
              </SelectTrigger>
              <TitledSelectContent title={L.addressLabel}>
                {shipping.map((address) => {
                  const isCurrent = isOrderAddress(address, current);
                  const marks = [
                    ...(address.defaultAddress ? [L.defaultMark] : []),
                    ...(isCurrent ? [L.currentMark] : []),
                  ];
                  return (
                    <SelectItem
                      key={address.addressId}
                      value={address.addressId}
                      disabled={isCurrent}
                    >
                      {`${formatAddress(address)} · ${address.phone}${marks.length > 0 ? ` (${marks.join(", ")})` : ""}`}
                    </SelectItem>
                  );
                })}
              </TitledSelectContent>
            </Select>
            {/* 17 BR-32: the order takes the chosen address's point (or none); booking sends it (09 BR-29) */}
            {shipping.some((a) => a.addressId === field.value) && (
              <AddressLocationStatus
                located={shipping.some((a) => a.addressId === field.value && a.latitude != null)}
              />
            )}
          </>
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
  const [outcome, setOutcome] = useState<ChangeOutcome>(null);
  const { mutate, isPending } = useChangeShippingAddress({
    onSuccess: (updated, variables) => {
      dialog.hookOptions.onSuccess();
      // Same address (picked by mistake, or changed to it meanwhile): the BE recorded nothing - no fee, no appendix.
      if (sameOrderAddress(order, updated)) {
        setOutcome("unchanged");
        return;
      }
      toast.success(L.success);
      setOutcome(
        variables.evidenceUploadId !== undefined || variables.evidenceMessageId !== undefined
          ? "changedWithAppendix"
          : "changed",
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
          setOutcome(null);
          dialog.show();
        }}
      >
        <MapPin className="size-3" /> {L.button}
      </Button>
      {outcome === "changedWithAppendix" && (
        <AddressChangeDoneNotice orderId={order.orderId} onDismiss={() => setOutcome(null)} />
      )}
      {outcome === "unchanged" && (
        <Notice tone="info" live className="mt-1.5">
          <span>
            {L.unchanged}{" "}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7"
              onClick={() => setOutcome(null)}
            >
              {L.dismiss}
            </Button>
          </span>
        </Notice>
      )}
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
            current={order}
            control={form.control}
            error={form.formState.errors.shippingAddressId?.message}
          />
          {signed && <AddressChangeConsentFields orderId={order.orderId} form={form} />}
        </FormDialogBody>
      </FormDialog>
    </>
  );
}
