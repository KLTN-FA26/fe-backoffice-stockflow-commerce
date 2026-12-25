"use client";

import { useState } from "react";

import { TAX_RATE_PERIOD_PERMISSIONS as P } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth/components/Can";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";

import { allowedActions } from "../lifecycle";
import { useDeleteTaxRatePeriod } from "../mutations";
import { useTaxRatePeriods } from "../queries";
import { formatRate } from "../selectors";

import { TAX_RATE_COPY as C, taxClassLabel } from "./copy";
import { TaxRatePeriodDialog } from "./TaxRatePeriodDialog";
import { taxRateColumns } from "./tax-rate-columns";

import type { TaxRatePeriod } from "../types";

/**
 * "Thuế suất GTGT" (chủ dự án 21/12/2026): thuế suất gốc của từng nhóm và các kỳ thuế suất tạm thời (vd 8% theo NĐ
 * 174/2025). Báo giá lập ngày nào lấy thuế suất của ngày đó, hoá đơn lấy của ngày giao (BE `TaxRates.onDay`). Kế toán
 * thêm kỳ; chỉ kỳ sắp tới sửa / xoá được. Cổng READ; nút theo CREATE / UPDATE / DELETE — UI-only, BE kiểm lại.
 */
export function TaxRatePeriodList() {
  const canRead = useCan(P.read);
  const canCreate = useCan(P.create);
  const canUpdate = useCan(P.update);
  const canDelete = useCan(P.delete);
  const query = useTaxRatePeriods(canRead);
  const remove = useDeleteTaxRatePeriod();
  const [editing, setEditing] = useState<TaxRatePeriod | "new" | null>(null);
  const [deleting, setDeleting] = useState<TaxRatePeriod | null>(null);

  if (!canRead) return <LoadErrorState error={null} kind="no-read" copy={C} />;
  if (query.isError)
    return <LoadErrorState error={query.error} copy={C} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <PageSkeleton variant="list" />;

  const { classes, periods } = query.data;
  const baseRates = classes
    .map((c) => `${taxClassLabel(c.taxClass)} ${formatRate(c.rate)}`)
    .join(" · ");
  // Only an upcoming period can be changed: with none in the list the "Thao tác" column would stand empty
  const changeable = periods.some(
    (p) => allowedActions(p.state, { update: canUpdate, delete: canDelete }).length > 0,
  );
  const confirmDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success(C.deleted),
      onError: (error) =>
        toast.error(error instanceof ApiError ? (C.errors[error.code] ?? C.failed) : C.failed),
      onSettled: () => setDeleting(null),
    });
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{C.pageTitle}</h1>
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={C.createAria}
            tooltip={C.addTitle}
            onClick={() => setEditing("new")}
          />
        </HeaderActions>
      )}
      <ListToolbar
        summaryItems={[]}
        onResetAll={() => undefined}
        resetDisabled
        note={`${C.col.baseRate}: ${baseRates}`}
      />
      <DataTable
        dense
        columns={taxRateColumns({
          canUpdate: canUpdate && changeable,
          canDelete: canDelete && changeable,
          onEdit: setEditing,
          onDelete: setDeleting,
        })}
        data={periods}
        rowKey={(p) => p.id}
        emptyState={
          <EmptyState title={C.empty} className="rounded-none border-0 bg-transparent py-10" />
        }
      />
      {editing && (
        <TaxRatePeriodDialog
          period={editing === "new" ? null : editing}
          classes={classes.map((c) => c.taxClass)}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
        title={C.deleteTitle}
        description={
          deleting ? `${taxClassLabel(deleting.taxClass)} ${formatRate(deleting.rate)}` : ""
        }
        confirmLabel={C.deleteConfirm}
        loading={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
