"use client";

import { useState } from "react";

import {
  EINVOICE_ENVIRONMENT_LABELS,
  EINVOICE_PROVIDER_LABELS,
  EINVOICE_SETTINGS_LABELS as L,
} from "@/constants/labels-einvoice";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { einvoiceErrorMessage } from "../errors";
import { useChangeAutoIssue } from "../mutations";
import { accountSource } from "../selectors";

import { deploymentText } from "./provider-account-text";

import type { EInvoiceProvider, EInvoiceSettings } from "../types";

/** A value the screen does not know yet reads as the server sends it. */
const environmentText = (code: string | null | undefined) =>
  code ? ((EINVOICE_ENVIRONMENT_LABELS as Readonly<Record<string, string>>)[code] ?? code) : "—";

/**
 * Nhà cung cấp đang dùng: môi trường, tài khoản, ký hiệu, và tự phát hành (WF-05 Q-1 §1.5: bật mặc định cho SePay, Quản trị chỉ
 * tắt khi có sự cố). UI-only: Backend phải re-check quyền sửa.
 */
export function ProviderInUsePanel({
  settings: s,
  inUse,
  canUpdate,
}: {
  settings: EInvoiceSettings;
  /** Its row in the providers list, once that list has loaded. */
  inUse: EInvoiceProvider | undefined;
  canUpdate: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const autoIssue = useChangeAutoIssue();
  const source = accountSource(inUse ?? { provider: s.provider });
  return (
    <DetailPanel title={L.inUse} description={canUpdate ? undefined : L.adminOnly}>
      <div className="space-y-4">
        <FactGrid>
          <Fact label={L.provider}>{EINVOICE_PROVIDER_LABELS[s.provider] ?? s.provider}</Fact>
          <Fact label={L.environment}>{environmentText(s.environment)}</Fact>
          {s.endpoint && <Fact label={L.endpoint}>{s.endpoint}</Fact>}
          <Fact label={L.account}>
            {source === "stored"
              ? (s.username ?? L.notStored)
              : source === "none"
                ? L.noAccountNeeded
                : deploymentText(inUse?.deploymentAccountReady)}
          </Fact>
          {source === "stored" && (
            <Fact label={L.password}>{s.secretSet ? L.passwordSet : L.notStored}</Fact>
          )}
          <Fact label={L.series}>
            {s.series.length === 0
              ? L.noSeries
              : s.series.map((x) => `${x.templateCode}${x.symbol} (${x.year})`).join(", ")}
          </Fact>
        </FactGrid>
        <div className="flex items-start gap-2 border-t border-(--table-line) pt-4">
          <Checkbox
            id="einvoice-auto-issue"
            aria-describedby="einvoice-auto-issue-hint"
            checked={s.autoIssue}
            disabled={!canUpdate || autoIssue.isPending}
            onCheckedChange={(checked) =>
              autoIssue.mutate(
                { autoIssue: checked === true, version: s.version },
                { onError: (failure) => setError(einvoiceErrorMessage(failure)) },
              )
            }
          />
          <div className="space-y-1">
            <Label htmlFor="einvoice-auto-issue" className="text-[0.8125rem]">
              {L.autoIssue}
            </Label>
            <p id="einvoice-auto-issue-hint" className="text-ink-tertiary text-xs">
              {L.autoIssueHint}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-danger text-[0.8125rem]">
            {error}
          </p>
        )}
      </div>
    </DetailPanel>
  );
}
