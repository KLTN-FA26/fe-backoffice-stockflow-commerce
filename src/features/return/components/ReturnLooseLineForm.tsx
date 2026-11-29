"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PackagePlus } from "lucide-react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { RETURN_LIMITS } from "@/constants/returns";
import { DirectUploadError, uploadFileDirect } from "@/lib/api/direct-upload";
import { ApiError } from "@/lib/api/error";
import { FilePickerField } from "@/components/shared/FilePickerField";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { returnEvidenceErrorMessage } from "../errors";
import { looseLineInputSchema } from "../input-schemas";
import { useRecordLooseLine } from "../mutations";
import { attachLoosePhoto, beginLoosePhotoUpload } from "../receipt-api";
import { looseAllowance } from "../receiving";
import { loosePhotoProblem } from "../selectors";

import { LooseSkuField } from "./LooseSkuField";
import { QuantityField } from "./QuantityField";

import type { LooseLineFormValues, ReturnLooseLine, ReturnProgress } from "../types";

const D = RETURN_RECEIPT_LABELS.detail.loose;
const RL = RETURN_RECEIVING_LABELS.loose;

/**
 * BE trả VALIDATION_FAILED chung khi SKU không thuộc đơn; ảnh của phiếu nhập chỉ nhận JPEG / PNG ≤ 20 MB (khác ảnh khiếu
 * nại). Còn lại: lỗi PUT lên kho, hoặc theo mã BE.
 */
function looseErrorMessage(failure: unknown): string {
  if (failure instanceof ApiError) {
    if (failure.code === "VALIDATION_FAILED") return D.invalid;
    if (failure.code === "UNSUPPORTED_MEDIA_TYPE") return D.photoWrongType;
    if (failure.code === "PAYLOAD_TOO_LARGE") return D.photoTooLarge;
    if (failure.code === "GOODS_RECEIPT_PHOTO_LIMIT_REACHED") return D.photoLimit;
  }
  return returnEvidenceErrorMessage(failure);
}

/**
 * WF-05: phiếu của yêu cầu trả hàng có số theo SKU (BE `returnProgress`) → chọn trong các SKU được duyệt kèm số còn nhận
 * được, không bắt nhớ mã; BE cũ → ô gõ SKU như trước. BE vẫn kiểm SKU và trần.
 */
export function ReturnLooseLineForm({
  receiptId,
  approved,
  lines,
}: {
  receiptId: string;
  approved: readonly ReturnProgress[] | null;
  /** Hàng lẻ đã ghi trên phiếu — ghi lại cùng SKU + lô thì thay dòng cũ, số của dòng đó được tính lại. */
  lines: readonly ReturnLooseLine[];
}) {
  const photoId = useId();
  const photoRef = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const record = useRecordLooseLine();
  const form = useForm<LooseLineFormValues>({
    resolver: zodResolver(looseLineInputSchema),
    defaultValues: { sku: "", lotNumber: "", quantity: Number.NaN },
  });
  const { errors } = form.formState;
  const sku = useWatch({ control: form.control, name: "sku" });
  const lot = useWatch({ control: form.control, name: "lotNumber" });
  const chosen = approved?.find((row) => row.sku === sku);
  const allowance = chosen ? looseAllowance(chosen, lines, lot) : undefined;
  const skuHint =
    allowance === undefined ? undefined : allowance > 0 ? RL.remaining(allowance) : RL.noRemaining;

  useEffect(() => () => controller.current?.abort(), []);

  const resetPhoto = () => {
    setPhoto(null);
    if (photoRef.current) photoRef.current.value = "";
  };

  // WF-05 Q-18: ảnh bắt buộc — tải ảnh thẳng lên kho, giữ thành ảnh nhận hàng của phiếu, rồi ghi dòng kèm `photoId`
  // handleSubmit chạy trong sự kiện submit, không lúc render (react-hooks/refs: hàm dùng ref)
  const onValid = async (values: LooseLineFormValues) => {
    setError(null);
    // WF-05 Q-18: không vượt số còn nhận được của SKU, cộng dòng cùng SKU + lô sắp bị thay (BE vẫn kiểm lại —
    // RETURN_LOOSE_EXCEEDS_APPROVED)
    const limit = chosen ? looseAllowance(chosen, lines, values.lotNumber) : undefined;
    if (limit !== undefined && values.quantity > limit) {
      form.setError("quantity", { message: RL.aboveRemaining(limit) });
      return;
    }
    const problem = loosePhotoProblem(photo);
    setPhotoError(problem);
    if (problem || !photo) return;
    const current = new AbortController();
    controller.current = current;
    setUploading(true);
    try {
      const uploadId = await uploadFileDirect({
        file: photo,
        signal: current.signal,
        declare: (declaration, signal) => beginLoosePhotoUpload(receiptId, declaration, signal),
      });
      const photoId = await attachLoosePhoto(receiptId, uploadId);
      await record.mutateAsync({ id: receiptId, ...values, photoId });
      form.reset();
      resetPhoto();
    } catch (failure: unknown) {
      if (!(failure instanceof DirectUploadError && failure.kind === "aborted"))
        setError(looseErrorMessage(failure));
    } finally {
      setUploading(false);
    }
  };
  const busy = uploading || record.isPending;

  return (
    <form
      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem] sm:items-end"
      onSubmit={(event) => void form.handleSubmit(onValid)(event)}
      noValidate
    >
      <FormField id="rr-loose-sku" label={D.sku} required error={errors.sku?.message}>
        <LooseSkuField form={form} approved={approved} error={errors.sku?.message} />
        {skuHint && <p className="text-ink-tertiary mt-1 text-xs">{skuHint}</p>}
      </FormField>
      <FormField id="rr-loose-lot" label={D.lot} error={errors.lotNumber?.message}>
        <Input
          maxLength={RETURN_LIMITS.lotMax}
          className={`${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)]`}
          {...fieldA11y("rr-loose-lot", errors.lotNumber?.message)}
          {...form.register("lotNumber")}
        />
      </FormField>
      <FormField id="rr-loose-qty" label={D.quantity} required error={errors.quantity?.message}>
        <QuantityField
          control={form.control}
          name="quantity"
          inputProps={{
            className: `${FORM_INPUT_CLASS} tabular-nums`,
            ...fieldA11y("rr-loose-qty", errors.quantity?.message),
          }}
        />
      </FormField>
      <div className="sm:col-span-2">
        <FormField id={photoId} label={D.photo} required error={photoError ?? undefined}>
          <FilePickerField
            inputRef={photoRef}
            accept={RETURN_LIMITS.loosePhotoTypes.join(",")}
            capture="environment"
            fileName={photo?.name}
            disabled={busy}
            {...fieldA11y(photoId, photoError ?? undefined)}
            onChange={(file) => {
              setPhoto(file);
              setPhotoError(file ? loosePhotoProblem(file) : null);
            }}
          />
        </FormField>
      </div>
      <Button type="submit" size="sm" disabled={busy}>
        <PackagePlus className="size-3.5" aria-hidden /> {uploading ? D.photoUploading : D.add}
      </Button>
      {error && (
        <div className="sm:col-span-3">
          <Notice tone="danger" live>
            {error}
          </Notice>
        </div>
      )}
    </form>
  );
}
