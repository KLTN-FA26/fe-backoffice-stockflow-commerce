"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADDRESS_GEO_SOURCE, ADMIN_ROUTES, TOAST_MESSAGES, UI_LABELS } from "@/constants";
import { PRICING_ERRORS, PRICING_LABELS } from "@/constants/labels-pricing-settings";
import { FREIGHT_BUDGET_SETTING_PERMISSIONS } from "@/constants/permissions";

import { serverErrorMessage } from "@/lib/api/error-message";

import { useCan } from "@/lib/auth";

import { fieldOfError, warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import {
  EMPTY_WAREHOUSE_FORM,
  warehouseCreateSchema,
} from "@/features/warehouse-map/input-schemas";
import { useCreateWarehouse } from "@/features/warehouse-map/mutations";
import {
  useSetWarehouseOrigin,
  warehouseOriginBody,
} from "@/features/warehouse-map/warehouse-origin";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { toast } from "@/components/shared/Toast";

import { WarehouseCreateFields } from "./WarehouseCreateFields";

import type { AddressPoint } from "@/lib/references/address-suggestions";
import type { WarehouseCreateBody, WarehouseCreateInput } from "@/features/warehouse-map/types";
import type { WarehouseOriginBody } from "@/features/warehouse-map/warehouse-origin";

const L = UI_LABELS.warehouseMap;
const POINT_ID = "wh-point";
const T = TOAST_MESSAGES.warehouseMap;

/**
 * Modal khai báo kho mới (docs 06 §4.1 bước 1, BE `POST /warehouses`): prefix, tên, địa chỉ, khung bản
 * đồ + xem trước khung. Mở từ nút "Tạo kho" của danh mục kho — chỉ hiện khi có
 * `warehouse-warehouses:CREATE` (UI-only, Backend phải re-check). Prefix trùng → lỗi ngay ô prefix;
 * tạo xong mở bản đồ của kho mới để bắt đầu vẽ.
 *
 * Điểm kho (hợp đồng Goong 04/12): người có `sales-freight-budget-settings:UPDATE` chọn điểm (gợi ý / ghim); tạo kho xong
 * gọi ngay đặt điểm. Điểm kiểm ở FE như Cài đặt cước (khung Việt Nam, địa chỉ ≤ 500) và chỉ đặt một lần → hỏi lại trước
 * khi tạo. Đặt điểm lỗi không chặn: kho đã tạo, "Chưa có điểm" (kèm lý do BE gửi), đặt lại ở Cài đặt cước.
 */
export function WarehouseCreateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateWarehouse();
  const saveOrigin = useSetWarehouseOrigin();
  // UI-only: Backend phải re-check quyền đặt điểm kho. Không có quyền → ẩn phần điểm, vẫn tạo kho được.
  const canSetOrigin = useCan(FREIGHT_BUDGET_SETTING_PERMISSIONS.update);
  const [originText, setOriginText] = useState("");
  const [point, setPoint] = useState<AddressPoint | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pointError, setPointError] = useState<string | undefined>(undefined);
  const [discarding, setDiscarding] = useState(false);
  /** Kho + điểm đã hợp lệ, chờ xác nhận lưu điểm (không sửa được sau đó). */
  const [confirming, setConfirming] = useState<{
    body: WarehouseCreateBody;
    origin: WarehouseOriginBody;
  } | null>(null);
  const form = useForm<WarehouseCreateInput, unknown, WarehouseCreateBody>({
    resolver: zodResolver(warehouseCreateSchema),
    mode: "onChange",
    defaultValues: EMPTY_WAREHOUSE_FORM,
  });
  const pending = create.isPending || saveOrigin.isPending;
  const dirty = form.formState.isDirty || originText !== "" || point !== null;
  const requestClose = () => {
    if (pending) return;
    if (dirty) setDiscarding(true);
    else onClose();
  };

  const createWarehouse = (body: WarehouseCreateBody, origin: WarehouseOriginBody | null) =>
    create.mutate(body, {
      // Kho mới có bản đồ rỗng → mở ngay bản đồ để vẽ (docs 06 §4.1 bước 2–7)
      onSuccess: (warehouse) => {
        const open = () => {
          onClose();
          router.push(ADMIN_ROUTES.warehouseMap.of(warehouse.prefix));
        };
        if (!origin) return open();
        saveOrigin.mutate(
          { warehouseId: warehouse.id, body: origin },
          {
            // BE 400 → lý do BE gửi; còn lại câu chung.
            onError: (error) =>
              toast.warning(T.originNotSaved, serverErrorMessage(error, PRICING_ERRORS)),
            onSettled: open,
          },
        );
      },
      onError: (error) => {
        setConfirming(null);
        const message = warehouseMapErrorMessage(error);
        if (fieldOfError(error) === "prefix") form.setError("prefix", { type: "server", message });
        else setServerError(message);
      },
    });

  const submit = form.handleSubmit((body) => {
    setServerError(null);
    if (!canSetOrigin || (!point && !originText.trim())) return createWarehouse(body, null);
    const origin = warehouseOriginBody.safeParse({
      version: null,
      address: originText.trim() || body.address,
      latitude: point?.latitude ?? NaN,
      longitude: point?.longitude ?? NaN,
      geoSource: point?.geoSource ?? ADDRESS_GEO_SOURCE,
    });
    if (!origin.success) {
      setPointError(origin.error.issues[0]?.message);
      document.getElementById(POINT_ID)?.focus();
      return;
    }
    setPointError(undefined);
    setConfirming({ body, origin: origin.data });
  });

  return (
    <>
      <FormDialog
        open
        onOpenChange={(next) => !next && requestClose()}
        className="sm:max-w-[880px]"
      >
        <FormDialogBody
          title={L.createTitle}
          submitLabel={L.form.submit}
          // Luôn bấm được: thiếu ô bắt buộc thì báo lỗi tại ô và đưa con trỏ tới ô thiếu đầu tiên (RHF shouldFocusError).
          canSubmit
          isPending={create.isPending || saveOrigin.isPending}
          error={serverError}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          {/* Thân của FormDialogBody tự cuộn — không thêm khung cuộn thứ hai (cuộn lồng trên mobile). */}
          <div>
            <WarehouseCreateFields
              form={form}
              origin={
                canSetOrigin
                  ? {
                      id: POINT_ID,
                      text: originText,
                      point,
                      error: pointError,
                      onText: (text) => {
                        setOriginText(text);
                        setPointError(undefined);
                      },
                      onPoint: (next) => {
                        setPoint(next);
                        if (next) setPointError(undefined);
                      },
                    }
                  : undefined
              }
            />
          </div>
        </FormDialogBody>
      </FormDialog>
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) =>
          !open && !create.isPending && !saveOrigin.isPending && setConfirming(null)
        }
        title={PRICING_LABELS.originConfirmTitle}
        description={PRICING_LABELS.originConfirmDescription}
        confirmLabel={PRICING_LABELS.originConfirm}
        variant="default"
        loading={create.isPending || saveOrigin.isPending}
        closeOnConfirm={false}
        onConfirm={() => confirming && createWarehouse(confirming.body, confirming.origin)}
      />
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={L.form.discardTitle}
        description={L.form.discardDescription}
        confirmLabel={L.form.discard}
        onConfirm={onClose}
      />
    </>
  );
}
