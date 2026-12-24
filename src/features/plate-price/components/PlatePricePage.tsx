"use client";

import { PLATE_PRICE_PERMISSIONS as P } from "@/constants";
import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { OfflineNotice } from "@/components/shared/OfflineNotice";
import { QueryActivity } from "@/components/shared/QueryActivity";

import { platePriceActions } from "../lifecycle";
import { usePlatePrices } from "../queries";
import { PlatePriceHistory } from "./PlatePriceHistory";
import { PlatePriceQueryState } from "./PlatePriceQueryState";
import { PlatePriceTable } from "./PlatePriceTable";

function Content() {
  // UI gating only: the BE re-checks READ / UPDATE on every request.
  const actions = platePriceActions(usePermissionChecker());
  const query = usePlatePrices();
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.title}</h1>
      <QueryActivity label={L.loading} />
      <OfflineNotice label={L.offline} />
      <PlatePriceQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && <PlatePriceTable list={query.data} canEdit={actions.edit} />}
      <PlatePriceHistory />
    </div>
  );
}

/** `/admin/plate-prices`: the price of one plate by print method, and by product type where it differs, with its history. */
export function PlatePricePage() {
  return (
    <PermissionBoundary permissions={[P.read]}>
      <Content />
    </PermissionBoundary>
  );
}
