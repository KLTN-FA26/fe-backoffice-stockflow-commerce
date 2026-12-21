"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Power, PowerOff } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRINT_MATRIX_LABELS,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_PERMISSIONS,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUS_TONE_KEY,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { printMethodActions } from "@/features/print-method/lifecycle";
import { usePrintMethod } from "@/features/print-method/queries";
import {
  printMethodCreateFormSchema,
  printMethodFormSchema,
} from "@/features/print-method/schemas";
import { formValuesOf, usageText } from "@/features/print-method/selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { NoteField } from "@/components/backoffice/NoteField";
import { Notice } from "@/components/shared/Notice";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { PrintMethodWizard } from "./create/PrintMethodWizard";
import { HistoryLink } from "./history/HistoryLink";
import { ImpactDialog } from "./matrix/ImpactDialog";
import { MatrixTable } from "./matrix/MatrixTable";
import { PrintMethodFields } from "./PrintMethodFields";
import { StatusDialog } from "./StatusDialog";
import { usePrintMethodSave } from "./usePrintMethodSave";

import type {
  PrintMethod,
  PrintMethodForm,
  PrintMethodFormOutput,
} from "@/features/print-method/types";

function EditorForm({ method }: { method: PrintMethod | null }) {
  const router = useRouter();
  const actions = printMethodActions(usePermissionChecker(), method?.status);
  const creating = method == null;
  const canSave = creating ? actions.create : actions.edit;
  const [toggling, setToggling] = useState(false);
  const form = useForm<PrintMethodForm, unknown, PrintMethodFormOutput>({
    resolver: zodResolver(creating ? printMethodCreateFormSchema : printMethodFormSchema),
    // `values`: tải lại sau khi lưu / dữ liệu cũ → form theo bản mới nhất.
    values: formValuesOf(method),
  });
  const save = usePrintMethodSave(method, form);
  const { pending, error, submit } = save;

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <ObjectHeader
        name={method?.name ?? L.newTitle}
        code={method?.code}
        status={
          method
            ? {
                tone: PRINT_METHOD_STATUS_TONE_KEY[method.status],
                label: PRINT_METHOD_STATUS_LABELS[method.status],
              }
            : undefined
        }
        meta={
          method ? (
            <>
              {method.usage && (
                <span className="text-ink-tertiary">{`${L.usage}: ${usageText(method.usage)}`}</span>
              )}
              <HistoryLink filter={{ method: method.id }} />
            </>
          ) : undefined
        }
        actions={
          method && actions.toggle ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => setToggling(true)}
            >
              {actions.toggle === "activate" ? (
                <Power className="size-3.5" aria-hidden />
              ) : (
                <PowerOff className="size-3.5" aria-hidden />
              )}
              {actions.toggle === "activate" ? L.activate : L.deactivate}
            </Button>
          ) : undefined
        }
      />
      <PrintMethodFields
        control={form.control}
        register={form.register}
        errors={form.formState.errors}
        creating={creating}
        disabled={pending || !canSave}
      />
      <MatrixTable
        rows={save.rows}
        draft={save.draft}
        onChange={save.setDraft}
        methodMax={save.methodMax}
        errors={save.cellErrors}
        disabled={pending || !canSave}
        notice={save.typesFailed ? PRINT_MATRIX_LABELS.typesUnavailable : undefined}
      />
      {canSave && (
        <div className="space-y-3">
          <NoteField
            id="print-method-note"
            label={L.note}
            rows={3}
            error={form.formState.errors.note?.message}
            disabled={pending}
            register={form.register("note")}
          />
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push(ADMIN_ROUTES.printMethods.list)}
            >
              {L.cancel}
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              {creating ? L.create : L.save}
            </Button>
          </div>
        </div>
      )}
      <ImpactDialog {...save.impactDialog} />
      {toggling && method && <StatusDialog method={method} onClose={() => setToggling(false)} />}
    </form>
  );
}

/** Tạo mới: wizard. Thiếu quyền tạo thì các ô khoá, không có nút tạo (Sale chỉ xem). */
function NewMethod() {
  const actions = printMethodActions(usePermissionChecker(), undefined);
  return <PrintMethodWizard canSave={actions.create} />;
}

function EditorContent({ id }: { id?: string }) {
  const query = usePrintMethod(id);
  useBreadcrumbLabel(id ?? "", query.data?.name);
  if (id && query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={L.errorCopy}
        back={{ href: ADMIN_ROUTES.printMethods.list, label: L.backToList }}
        onRetry={() => void query.refetch()}
      />
    );
  if (id && query.isPending) return <PageSkeleton variant="detail" />;
  return (
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{query.data?.name ?? L.newTitle}</h1>
      {id ? <EditorForm method={query.data ?? null} /> : <NewMethod />}
    </div>
  );
}

/**
 * Tạo (`id` vắng, theo wizard) hoặc xem / sửa một cách in (FE-02 §B1). Xem cần `product-print-methods:VIEW_PAGE`; ô chỉ sửa được
 * khi có CREATE (tạo) / UPDATE (sửa) — Sale chỉ xem. Ma trận sửa cùng cách in: chỉ gửi `cells` khi ma trận đổi.
 */
export function PrintMethodEditor({ id }: { id?: string }) {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]}>
      <EditorContent id={id} />
    </PermissionBoundary>
  );
}
