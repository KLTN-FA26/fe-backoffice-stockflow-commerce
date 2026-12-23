"use client";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { ADMIN_ROUTES, PLATE_PRICE_PERMISSIONS, PLATE_SET_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { usePrintMethodNames } from "@/lib/references/print-method-names";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { displayStatusOf, plateSetActionsOf } from "../../lifecycle";
import { usePlateSet } from "../../queries";
import { plateSetName } from "../../selectors";
import { PLATE_SET_COPY } from "../copy";
import { PlateSetStatusTag } from "../PlateSetTags";
import { PlateSetActions } from "./PlateSetActions";
import { PlateSetFacts, PlateSetLinks } from "./PlateSetFacts";
import { PlateSetRecords } from "./PlateSetRecords";

function PlateSetDetailContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canRead = can(PLATE_SET_PERMISSIONS.read);
  const query = usePlateSet(id, { enabled: canRead });
  const set = query.data;
  const methods = usePrintMethodNames();
  useBreadcrumbLabel(id, set ? plateSetName(set) : undefined);
  const back = { href: ADMIN_ROUTES.plateSets.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={PLATE_SET_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={PLATE_SET_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!set) return <PageSkeleton variant="detail" />;
  const actions = plateSetActionsOf(set, {
    update: can(PLATE_SET_PERMISSIONS.update),
    price: can(PLATE_PRICE_PERMISSIONS.update),
  });

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={`${PLATE_SET_LABELS.pageTitle} — ${plateSetName(set)}`}
        status={<PlateSetStatusTag status={displayStatusOf(set)} />}
        meta={<span>{methods.nameOf(set.methodCode)}</span>}
        actions={<PlateSetActions set={set} actions={actions} />}
      />
      <PlateSetFacts set={set} />
      <PlateSetLinks set={set} />
      <PlateSetRecords history={set.history ?? []} uses={set.productionOrders ?? []} />
    </div>
  );
}

/** Chi tiết bộ khuôn: dữ kiện, bộ liên quan, lệnh sản xuất đã in, lịch sử; thao tác theo trạng thái cho Điều phối / Quản trị. */
export function PlateSetDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PLATE_SET_PERMISSIONS.viewPage]}>
      <PlateSetDetailContent id={id} />
    </PermissionBoundary>
  );
}
