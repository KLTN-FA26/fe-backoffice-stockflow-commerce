"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import { ORDER_SHIPPING_ADDRESS_LABELS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { ADDRESS_CHANGE_LABELS as A } from "@/constants/labels-address-change";
import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth/components/Can";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { ADDRESS_CHANGE_ACTION, ADDRESS_CONSENT_CODES } from "../address-change-errors";
import { sameOrderAddress } from "../address-change-rules";
import {
  addressChangeFormSchema,
  emptyAddressChangeForm,
  toAddressChangeBody,
} from "../address-change-schemas";
import { useChangeShippingAddress } from "../mutations";
import { useSalesContract } from "../sales-contract-queries";

import { AddressChangeConsentFields } from "./contract/AddressChangeConsentFields";
import { AddressChangeDoneNotice } from "./contract/AddressChangeDoneNotice";
import { OrderAddressChoice } from "./OrderAddressChoice";
import { useOrderActionDialog } from "./useOrderActionDialog";

import type { AddressChangeFormOutput, AddressChangeFormValues } from "../address-change-schemas";
import type { OrderAddressFields } from "../address-change-rules";
import type { Order } from "../types";

const L = ORDER_SHIPPING_ADDRESS_LABELS;

type ActionOrder = Pick<Order, "orderId" | "orderNumber" | "customerId"> & OrderAddressFields;

/** What the change came to: a new address (with the appendix when evidence was sent), or none at all. */
type ChangeOutcome = "changed" | "changedWithAppendix" | "unchanged" | null;

/**
 * Sale đổi địa chỉ giao của đơn (docs 17 §4.7 bước 23-24, BR-16; 08 BR-04): chọn địa chỉ giao khác trong sổ địa chỉ của
 * khách, hoặc thêm mới / ghim ngay trên bản đồ (`OrderAddressChoice`, 18 BR-13). Hiện hay không do
 * `canChangeShippingAddress` quyết (mã quyền + chưa dán nhãn + bước cho đổi). 409
 * ORDER_ADDRESS_LOCKED (vừa có thùng dán nhãn) → đóng, tải lại đơn, báo.
 * E-BO6 (HOP-DONG-API-2 §C3, QUYET-DINH C3): when the order's contract is signed, the change also needs a note, the
 * customer's consent (`AddressChangeConsentFields`) and lands in the contract's appendix; its surcharge is entered later
 * by the Accountant (HOP-DONG-API-L6 §E). A DRAFT order keeps the plain form. UI-only — the BE re-checks the shape (400 ORDER_ADDRESS_CHANGE_*).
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
          <OrderAddressChoice
            customerId={customerId}
            current={order}
            control={form.control}
            error={form.formState.errors.shippingAddressId?.message}
            onChoose={(addressId) =>
              form.setValue("shippingAddressId", addressId, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
          {signed && <AddressChangeConsentFields orderId={order.orderId} form={form} />}
        </FormDialogBody>
      </FormDialog>
    </>
  );
}
