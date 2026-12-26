"use client";

import { useState } from "react";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { digestTime } from "../selectors";
import { DefaultPolicyDialog } from "./DefaultPolicyDialog";

import type { MarginDefaults } from "../types";

interface DefaultPolicyPanelProps {
  defaults: MarginDefaults;
  canEdit: boolean;
}

/** Layer (a): the company's pair, always there, and the settings of the cost flow. */
export function DefaultPolicyPanel({ defaults: d, canEdit }: DefaultPolicyPanelProps) {
  // The dialog keeps the version it opened on: a reload behind it must not turn a stale save into an overwrite.
  const [editing, setEditing] = useState<MarginDefaults | null>(null);
  return (
    <DetailPanel
      title={L.defaults}
      description={canEdit ? undefined : L.readOnly}
      actions={
        canEdit && (
          <Button variant="outline" size="sm" onClick={() => setEditing(d)}>
            {L.edit}
          </Button>
        )
      }
    >
      <FactGrid columns={4}>
        <Fact label={L.min}>{formatRatePercent(d.minMarkupPercent)}</Fact>
        <Fact label={L.target}>{formatRatePercent(d.targetMarkupPercent)}</Fact>
        <Fact label={L.step}>{formatMoney(d.suggestedPriceStep, "VND")}</Fact>
        <Fact label={L.digest}>{digestTime(d.costDigestTime)}</Fact>
        <Fact label={L.validity}>{d.costValidityDays}</Fact>
        <Fact label={L.notice}>{d.costExpiryNoticeDays}</Fact>
        <Fact label={L.costDue}>{d.costRequestDueHours}</Fact>
        <Fact label={L.reviewDue}>{d.priceReviewDueHours}</Fact>
        {/* Nobody has changed the first settings: there is nothing to name yet */}
        {d.updatedByName && <Fact label={L.updatedBy}>{d.updatedByName}</Fact>}
        {d.updatedAt && <Fact label={L.updatedAt}>{formatDateTime(d.updatedAt)}</Fact>}
      </FactGrid>
      {canEdit && editing && (
        <DefaultPolicyDialog defaults={editing} close={() => setEditing(null)} />
      )}
    </DetailPanel>
  );
}
