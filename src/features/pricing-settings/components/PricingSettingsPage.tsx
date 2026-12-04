"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import {
  PRICING_SETTINGS_PERMISSIONS as P,
  PRICING_KEYS,
  PRICING_TABS as T,
} from "@/constants/pricing-settings";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { OfflineNotice } from "@/components/shared/OfflineNotice";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { QueryActivity } from "@/components/shared/QueryActivity";

import { pricingActions } from "../lifecycle";
import { PlateFeesPanel } from "./PlateFeesPanel";
import { PlateHistory, ThresholdHistory } from "./PricingHistory";
import { ThresholdPanel } from "./ThresholdPanel";

const TABS = [
  { value: T.threshold, label: L.threshold },
  { value: T.plates, label: L.plates },
  { value: T.changes, label: L.plateHistory },
];
function Content() {
  const actions = pricingActions(usePermissionChecker());
  const [tab, setTab] = useQueryState(
    PRICING_KEYS.tab,
    parseAsStringLiteral(Object.values(T)).withDefault(T.threshold),
  );
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.title}</h1>
      <QueryActivity label={L.loading} />
      <OfflineNotice label={L.offline} />
      <PageTabs
        tabs={TABS}
        value={tab}
        onChange={(v) => void setTab(v)}
        idPrefix="pricing"
        ariaLabel={L.title}
      />
      {tab === T.threshold && (
        <PageTabPanel value={T.threshold} idPrefix="pricing">
          <ThresholdPanel canEdit={actions.edit} />
          <ThresholdHistory />
        </PageTabPanel>
      )}
      {tab === T.plates && (
        <PageTabPanel value={T.plates} idPrefix="pricing">
          <PlateFeesPanel canEdit={actions.edit} />
        </PageTabPanel>
      )}
      {tab === T.changes && (
        <PageTabPanel value={T.changes} idPrefix="pricing">
          <PlateHistory />
        </PageTabPanel>
      )}
    </div>
  );
}
export function PricingSettingsPage() {
  return (
    <PermissionBoundary permissions={[P.read]}>
      <Content />
    </PermissionBoundary>
  );
}
