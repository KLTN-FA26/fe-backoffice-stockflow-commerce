"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ORDER_RELEASE_LABELS, ORDER_RELEASE_PLAN_LABELS } from "@/constants";
import { Notice } from "@/components/shared/Notice";
import { toast } from "@/components/shared/Toast";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { useReleaseOrder } from "../mutations";
import { useReleaseWarnings } from "../queries";
import { releasePlanView } from "../release-plan";
import { releaseFormSchema } from "../release-schemas";

import { OrderRefusalAlert } from "./OrderRefusalAlert";
import { ReleaseBatchField } from "./ReleaseBatchField";
import { ReleaseOverdueWarning } from "./ReleaseOverdueWarning";
import { ReleaseWarehouseField } from "./ReleaseWarehouseField";
import { useReleaseAttempt } from "./useReleaseAttempt";
import { useWarehouseName } from "./useWarehouseName";

import type { OrderEstimateSlot } from "../estimate-slot";
import type { ReleaseFormValues } from "../release-schemas";
import type { Order } from "../types";

interface OrderReleaseDialogProps {
  order: Pick<Order, "orderId" | "orderNumber" | "lines"> & {
    warehouseName?: string | null;
    /** L1: kho Sale đã chọn (BE `shippingWarehouseName`) — tên hiện ở ô kho. */
    shippingWarehouseName?: string | null;
  };
  /** Có `sales-order-delivery-batches:READ` — mới đọc được lịch giao để chọn đợt (xem `ReleaseBatchField`). */
  canChooseBatch: boolean;
  /** Khe "Ước tính xếp xe": nhận kho đang chọn (đơn CONFIRMED chưa có kho). */
  /** Kho xuất Sale đã chọn cho đơn (nếu có) — chọn sẵn ở ô kho. */
  defaultWarehouseId?: string | null;
  estimateSlot?: OrderEstimateSlot;
  onClose: () => void;
}

/**
 * Release đơn cho kho xuất (`POST /orders/{id}/release`, docs 17 §4.2 bước 5, BR-03), kiểm bằng zod (react-hook-form):
 * chọn kho xuất; khách của đơn có đợt thanh toán quá hạn thì hiện cảnh báo ngay khi mở (không chặn release); với đơn có lịch giao và người có quyền đọc lịch thì chọn thêm đợt giao (BR-29, mặc định đợt kế tiếp).
 * Không còn hình thức giao (mọi đơn giao nguyên chuyến, BR-16). Mỗi lần thử mang một `Idempotency-Key`; lý do BE từ
 * chối (thiếu hàng giữ, sai kho, không phải đợt kế tiếp…) hiện trong hộp thoại, không đóng.
 */
export function OrderReleaseDialog({
  order,
  canChooseBatch,
  defaultWarehouseId,
  estimateSlot,
  onClose,
}: OrderReleaseDialogProps) {
  const L = ORDER_RELEASE_LABELS;
  const { mutate, isPending } = useReleaseOrder();
  // D58 §2.F: `plan` đổi ngay khi Sale quyết / rút / một đợt bàn giao — lấy lại mỗi lần mở (staleTime 0)
  const plan = releasePlanView(useReleaseWarnings(order.orderId).data?.plan);
  const lockedName = useWarehouseName(plan.lockedWarehouseId);
  const release = useReleaseAttempt(onClose, {
    planKind: plan.kind ?? undefined,
    warehouseName: lockedName,
  });
  const preset = plan.lockedWarehouseId ?? defaultWarehouseId ?? plan.suggestedWarehouseId;
  const form = useForm<ReleaseFormValues>({
    resolver: zodResolver(releaseFormSchema),
    mode: "onChange",
    defaultValues: { warehouseId: defaultWarehouseId ?? "", deliveryBatchId: "" },
  });
  const warehouseId = useWatch({ control: form.control, name: "warehouseId" });
  // Kho Sale chọn / kho của `plan` có thể về sau khi hộp thoại đã mở (truy vấn tải muộn): đồng bộ vào form, nếu không ô
  // kho trống mà không có ô chọn → kẹt ở "Chọn kho xuất hàng". Kho bị khoá (hàng hoàn về) luôn thắng.
  useEffect(() => {
    const current = form.getValues("warehouseId");
    if (preset && (!current || (plan.lockedWarehouseId && current !== preset))) {
      form.setValue("warehouseId", preset, { shouldValidate: true });
    }
  }, [preset, plan.lockedWarehouseId, form]);
  const batchId = useWatch({ control: form.control, name: "deliveryBatchId" }) ?? "";
  const setBatch = useCallback(
    (value: string) => form.setValue("deliveryBatchId", value, { shouldValidate: true }),
    [form],
  );

  const submit = form.handleSubmit((values) => {
    release.clearRefusal();
    const request = {
      id: order.orderId,
      warehouseId: values.warehouseId,
      // Hàng giao lại: đợt theo `plan` (ô đợt bị ẩn); còn lại theo ô đợt, trống = đợt kế tiếp
      deliveryBatchId: plan.hideBatchField ? plan.batchId : values.deliveryBatchId || undefined,
    };
    mutate(
      { ...request, idempotencyKey: release.idempotencyKeyFor(request) },
      {
        onSuccess: () => {
          release.finishAttempt();
          toast.success(L.success);
          onClose();
        },
        onError: (error) =>
          release.onError(error, (message) =>
            form.setError("warehouseId", { type: "server", message }),
          ),
      },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <FormDialogBody
        title={plan.title}
        description={L.description(order.orderNumber)}
        submitLabel={L.submit}
        canSubmit={form.formState.isValid && plan.blocked === null}
        isPending={isPending}
        error={null}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <ReleaseOverdueWarning orderId={order.orderId} />
        {plan.blocked && (
          <Notice tone="warning" live>
            <span className="block font-medium">{ORDER_RELEASE_PLAN_LABELS.blockedTitle}</span>
            {plan.blocked}
          </Notice>
        )}
        <ReleaseWarehouseField
          value={warehouseId}
          onChange={(value) => form.setValue("warehouseId", value, { shouldValidate: true })}
          error={form.formState.errors.warehouseId?.message}
          chosenWarehouseId={plan.lockedWarehouseId ?? defaultWarehouseId}
          chosenWarehouseName={
            plan.lockedWarehouseId
              ? lockedName
              : (order.shippingWarehouseName ?? order.warehouseName)
          }
          chosenHint={
            plan.lockedWarehouseId ? ORDER_RELEASE_PLAN_LABELS.redeliveryWarehouseHint : undefined
          }
        />
        {canChooseBatch && !plan.hideBatchField && (
          <ReleaseBatchField orderId={order.orderId} value={batchId} onChange={setBatch} />
        )}
        {estimateSlot?.({
          placement: "release-dialog",
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          warehouseId: warehouseId || null,
          released: false,
          lines: order.lines,
        })}
        {release.refusal && <OrderRefusalAlert view={release.refusal} />}
      </FormDialogBody>
    </FormDialog>
  );
}
