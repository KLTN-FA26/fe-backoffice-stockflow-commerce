"use client";

import { useState } from "react";

import {
  EINVOICE_PROVIDER_LABELS,
  EINVOICE_SETTINGS_LABELS as L,
} from "@/constants/labels-einvoice";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { einvoiceErrorMessage } from "../errors";
import { useActivateProvider } from "../mutations";
import { accountSource } from "../selectors";

import { providerAccountText } from "./provider-account-text";
import { ProviderAccountForm } from "./ProviderAccountForm";

import type { EInvoiceProvider } from "../types";

/** Các nhà cung cấp chưa dùng: tình trạng tài khoản, form tài khoản (khi lưu ở đây) và nút chuyển sang dùng. */
export function OtherProviders({
  providers,
  canUpdate,
}: {
  providers: readonly EInvoiceProvider[];
  canUpdate: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const activate = useActivateProvider();
  if (providers.length === 0) return null;
  return (
    <DetailPanel title={L.others} flush>
      <ul className="divide-y divide-(--table-line)">
        {providers.map((provider) => {
          const text = providerAccountText(provider);
          return (
            <li key={provider.provider} className="space-y-3 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-ink-primary text-[0.8125rem] font-medium">
                    {EINVOICE_PROVIDER_LABELS[provider.provider] ?? provider.provider}
                  </h3>
                  {text && <p className="text-ink-tertiary text-xs">{text}</p>}
                </div>
                {canUpdate && !provider.active && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={activate.isPending}
                    onClick={() =>
                      activate.mutate(
                        { provider: provider.provider, version: provider.version },
                        { onError: (failure) => setError(einvoiceErrorMessage(failure)) },
                      )
                    }
                  >
                    {L.use}
                  </Button>
                )}
              </div>
              {canUpdate && accountSource(provider) === "stored" && (
                <ProviderAccountForm provider={provider} />
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-danger px-4 pb-3 text-[0.8125rem]">
          {error}
        </p>
      )}
    </DetailPanel>
  );
}
