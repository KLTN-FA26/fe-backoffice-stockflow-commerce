"use client";

import { useState } from "react";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { Button } from "@/components/ui/button";

import { useDistancePolicy } from "../distance-queries";
import { DistancePolicyDialog } from "./DistancePolicyDialog";

import type { DistancePolicy } from "../distance-types";

interface PolicyBandsProps {
  policy: DistancePolicy;
  pageKey: string;
}

export function PolicyBands({ policy, pageKey }: PolicyBandsProps) {
  return (
    <SettingsTable
      rows={policy.bands}
      pageKey={pageKey}
      rowKey={(r) => r.code}
      caption={L.policy}
      columns={[
        { key: C.code, header: L.code, cell: (b) => b.code },
        { key: C.fromKm, header: L.fromKm, align: "right", cell: (b) => formatNumber(b.fromKm) },
        {
          key: C.toKm,
          header: L.toKm,
          align: "right",
          cell: (b) => (b.toKm === null ? L.open : formatNumber(b.toKm)),
        },
        {
          key: C.dropFee,
          header: L.dropFee,
          align: "right",
          cell: (b) => formatMoney(b.dropFee, "VND"),
        },
        {
          key: C.pricePerM3,
          header: L.pricePerM3,
          align: "right",
          cell: (b) => formatMoney(b.pricePerM3, "VND"),
        },
        {
          key: C.pricePerExtraKm,
          header: L.extraKm,
          align: "right",
          cell: (b) =>
            b.pricePerExtraKm === null ? L.unknown : formatMoney(b.pricePerExtraKm, "VND"),
        },
      ]}
    />
  );
}
interface DistancePolicyPanelProps {
  canEdit: boolean;
}

export function DistancePolicyPanel({ canEdit }: DistancePolicyPanelProps) {
  const query = useDistancePolicy(true);
  const [editing, setEditing] = useState<DistancePolicy | null>(null);
  const policy = query.data;
  return (
    <DetailSection
      title={L.policy}
      bare
      actions={
        canEdit &&
        policy && (
          <Button size="sm" variant="outline" onClick={() => policy && setEditing(policy)}>
            {L.edit}
          </Button>
        )
      }
    >
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {policy && (
        <>
          <DetailPanel title={L.version}>
            <FactGrid columns={3}>
              <Fact label={L.version}>{policy.versionNo}</Fact>
              <Fact label={L.minimumFee}>{formatMoney(policy.minimumFee, "VND")}</Fact>
              <Fact label={L.roundingStep}>{formatMoney(policy.roundingStep, "VND")}</Fact>
            </FactGrid>
          </DetailPanel>
          <PolicyBands policy={policy} pageKey={PAGES.policyBands} />
        </>
      )}
      {canEdit && editing && policy && (
        <DistancePolicyDialog policy={editing} close={() => setEditing(null)} />
      )}
    </DetailSection>
  );
}
