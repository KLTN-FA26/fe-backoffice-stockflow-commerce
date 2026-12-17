"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { OfflineNotice } from "@/components/shared/OfflineNotice";
import { QueryActivity } from "@/components/shared/QueryActivity";

import { marginActions } from "../lifecycle";
import { MARGIN_POLICY_PERMISSIONS as P } from "../pending-shared";
import { useMarginPolicy } from "../queries";
import { DefaultPolicyPanel } from "./DefaultPolicyPanel";
import { MarginHistory } from "./MarginHistory";
import { MarginQueryState } from "./MarginQueryState";
import { ProductTypesPanel } from "./ProductTypesPanel";

function Content() {
  // UI gating only: the BE re-checks READ / UPDATE on every request.
  const actions = marginActions(usePermissionChecker());
  const query = useMarginPolicy();
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.title}</h1>
      <QueryActivity label={L.loading} />
      <OfflineNotice label={L.offline} />
      <MarginQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        skeleton="h-48"
      />
      {query.data && (
        <>
          <DefaultPolicyPanel defaults={query.data.defaults} canEdit={actions.edit} />
          <ProductTypesPanel
            types={query.data.productTypes}
            defaults={query.data.defaults}
            canEdit={actions.edit}
          />
        </>
      )}
      <MarginHistory />
    </div>
  );
}

/** `/admin/margin-policy` (C3): the three-layer margin policy, its impact preview and its history. */
export function MarginPolicyPage() {
  return (
    <PermissionBoundary permissions={[P.read]}>
      <Content />
    </PermissionBoundary>
  );
}
