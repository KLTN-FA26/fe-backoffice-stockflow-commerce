"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";

import { ADMIN_ROUTES, PRINT_MATRIX_LABELS as M } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { previewPrintMethodImpact } from "@/features/print-method/api";
import { PRINT_METHOD_FIELD_CODES, printMethodErrorMessage } from "@/features/print-method/errors";
import {
  cellErrorKeys,
  cellIssues,
  draftsFromCells,
  matrixChanged,
  matrixRows,
  toCellRequests,
} from "@/features/print-method/matrix";
import { useCreatePrintMethod, useUpdatePrintMethod } from "@/features/print-method/mutations";
import { usePrintProductTypes } from "@/features/print-method/queries";
import { toPrintMethodBody } from "@/features/print-method/selectors";

import type { UseFormReturn } from "react-hook-form";
import type { MatrixDraft } from "@/features/print-method/matrix";
import type {
  PrintMethod,
  PrintMethodForm,
  PrintMethodFormOutput,
} from "@/features/print-method/types";

type FormField = Parameters<UseFormReturn<PrintMethodForm>["setError"]>[0];

/**
 * Luồng lưu cách in (FE-02 §7 "Sửa cách in": sửa → `/impact` → xác nhận → PUT). Giữ bản nháp ma trận; chỉ gửi `cells`
 * khi ma trận thật sự đổi (gửi = thay cả ma trận). Tạo: không có tác động để xem, gửi thẳng. Lỗi BE `cells[i].<trường>`
 * gắn về đúng ô; lỗi đặc tả về đúng ô form; `OPTIMISTIC_LOCK` → mutation tải lại, không tự gửi lại.
 */
export function usePrintMethodSave(
  method: PrintMethod | null,
  form: UseFormReturn<PrintMethodForm, unknown, PrintMethodFormOutput>,
  /** Wizard tạo: nhận tên các ô BE báo lỗi (gồm `cells[i].…`) để về bước chứa ô đó. */
  onFailedFields?: (fields: readonly string[]) => void,
) {
  const router = useRouter();
  const types = usePrintProductTypes();
  const create = useCreatePrintMethod();
  const update = useUpdatePrintMethod();
  const impact = useMutation({ mutationFn: previewPrintMethodImpact });
  const saved = draftsFromCells(method?.cells ?? []);
  const [draft, setDraft] = useState<MatrixDraft>(saved);
  const [loadedVersion, setLoadedVersion] = useState(method?.version);
  if (method?.version !== loadedVersion) {
    // Bản mới từ BE (lưu xong / tải lại vì dữ liệu cũ) → ma trận theo bản đó.
    setLoadedVersion(method?.version);
    setDraft(saved);
  }
  const [cellErrors, setCellErrors] = useState<Readonly<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [pendingBody, setPendingBody] = useState<Record<string, unknown> | null>(null);
  const rows = matrixRows(types.data ?? [], method?.cells ?? []);
  const methodMax = Number(form.watch("maxColours")) || method?.maxColours || null;

  const fail = (failure: unknown, sentCells: readonly Record<string, unknown>[]) => {
    setError(printMethodErrorMessage(failure));
    if (!(failure instanceof ApiError)) return;
    const taken = PRINT_METHOD_FIELD_CODES[failure.code];
    if (taken) form.setError(taken, { type: "server", message: failure.message });
    for (const [field, message] of Object.entries(failure.fieldErrors ?? {}))
      if (field in form.getValues()) form.setError(field as FormField, { type: "server", message });
    setCellErrors(cellErrorKeys(failure.fieldErrors, sentCells));
    onFailedFields?.([...(taken ? [taken] : []), ...Object.keys(failure.fieldErrors ?? {})]);
  };

  const submit = form.handleSubmit((values) => {
    setError(null);
    setCellErrors({});
    const invalid = rows.some((row) =>
      Object.entries(draft).some(([key, cell]) => {
        const [typeId, layout = ""] = key.split("|");
        return (
          typeId === row.id &&
          Object.keys(cellIssues(cell, row.shape, layout, methodMax)).length > 0
        );
      }),
    );
    if (invalid) return setError(M.cellErrors);
    const body = toPrintMethodBody(values, method);
    if (matrixChanged(draft, saved)) body.cells = toCellRequests(draft, rows);
    const sentCells = (body.cells as Record<string, unknown>[] | undefined) ?? [];
    if (!method)
      return create.mutate(body, {
        onSuccess: (created) => router.replace(ADMIN_ROUTES.printMethods.detail(created.id)),
        onError: (failure) => fail(failure, sentCells),
      });
    setPendingBody(body);
    impact.mutate({ id: method.id, body });
  });

  const confirm = () => {
    if (!method || !pendingBody) return;
    const sentCells = (pendingBody.cells as Record<string, unknown>[] | undefined) ?? [];
    update.mutate(
      { id: method.id, body: pendingBody },
      {
        onSuccess: () => setPendingBody(null),
        onError: (failure) => {
          setPendingBody(null);
          fail(failure, sentCells);
        },
      },
    );
  };

  return {
    submit,
    draft,
    setDraft,
    rows,
    methodMax,
    typesFailed: types.isError,
    cellErrors,
    error,
    pending: create.isPending || update.isPending,
    impactDialog: {
      open: pendingBody != null,
      impact: impact.data,
      loading: impact.isPending,
      failed: impact.isError,
      saving: update.isPending,
      onConfirm: confirm,
      onCancel: () => {
        setPendingBody(null);
        impact.reset();
      },
    },
  };
}
