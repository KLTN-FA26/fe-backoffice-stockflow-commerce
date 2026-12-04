"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS } from "@/constants";

import { warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import {
  EMPTY_LOCATION_LABEL_FORM,
  labelSelectionOf,
  locationLabelSchema,
} from "@/features/warehouse-map/location-label-schema";
import { printableLabelCodes } from "@/features/warehouse-map/location-labels";
import { usePrintLocationLabels } from "@/features/warehouse-map/mutations";

import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

import { LabelScopeFields } from "./LabelScopeFields";

import type {
  LocationLabelBody,
  LocationLabelInput,
  WarehouseLayout,
} from "@/features/warehouse-map/types";

const P = UI_LABELS.warehouseMap.print;
const LABELS = { ...P, close: P.cancel };

/**
 * In nhãn vị trí (docs 06 §4.3, BR-17 — FE SCRUM-667): chọn cả kho / một kệ (tuỳ tầng) / một zone / danh sách mã + khổ
 * nhãn → BE trả PDF theo thứ tự đi → xem trước ngay trong dialog, In (hộp thoại in của trình duyệt) hoặc Tải xuống.
 * Mở từ thanh công cụ bản đồ (cấp kho) hoặc chi tiết kệ (`shelfId` — chọn sẵn phạm vi "Một kệ"); ai xem được bản đồ
 * (`warehouse-locations:READ`) đều in được — Backend phải re-check.
 */
export function LocationLabelsDialog({
  layout,
  shelfId,
  onClose,
}: {
  layout: WarehouseLayout;
  shelfId?: string;
  onClose: () => void;
}) {
  const print = usePrintLocationLabels();
  const [serverError, setServerError] = useState<string | null>(null);
  const [file, setFile] = useState<{ url: string; fileName: string; request: string } | null>(null);
  // Bố cục đổi (refetch nền) → kiểm lại mã / số nhãn trên bố cục mới
  const schema = useMemo(() => locationLabelSchema(layout), [layout]);
  const form = useForm<LocationLabelInput, unknown, LocationLabelBody>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: shelfId
      ? { ...EMPTY_LOCATION_LABEL_FORM, scope: "SHELF", shelfId }
      : EMPTY_LOCATION_LABEL_FORM,
  });

  // Một blob URL cho mỗi file; thu hồi khi tạo lại hoặc đóng
  useEffect(() => (file ? () => URL.revokeObjectURL(file.url) : undefined), [file]);
  const values = useWatch({ control: form.control });
  // File gắn với lựa chọn đã gửi: đổi lựa chọn → file cũ không còn đúng, ẩn xem trước tới khi tạo lại
  const request = JSON.stringify(values);
  const count = printableLabelCodes(layout, labelSelectionOf(form.getValues())).length;

  const submit = form.handleSubmit((body) => {
    setServerError(null);
    print.mutate(
      { warehouseId: layout.warehouse.id, body },
      {
        onSuccess: ({ blob, fileName }) =>
          setFile({ url: URL.createObjectURL(blob), fileName, request }),
        onError: (failure) => setServerError(warehouseMapErrorMessage(failure)),
      },
    );
  });

  return (
    <PrintPreviewDialog
      labels={LABELS}
      description={P.description}
      options={<LabelScopeFields form={form} layout={layout} disabled={print.isPending} />}
      summary={P.count(count)}
      file={file}
      stale={!!file && file.request !== request}
      canGenerate={form.formState.isValid}
      isPending={print.isPending}
      error={serverError}
      onGenerate={() => void submit()}
      onClose={onClose}
    />
  );
}
