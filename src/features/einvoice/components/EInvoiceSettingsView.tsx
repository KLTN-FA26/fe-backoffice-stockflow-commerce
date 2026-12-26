"use client";

import { EINVOICE_SETTINGS_PERMISSIONS } from "@/constants/einvoice";
import {
  EINVOICE_PROVIDER_LABELS,
  EINVOICE_SETTINGS_LABELS as L,
} from "@/constants/labels-einvoice";
import { useCan } from "@/lib/auth/components/Can";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useEInvoiceProviders, useEInvoiceSettings } from "../queries";
import { accountSource } from "../selectors";

import { EINVOICE_COPY } from "./copy";
import { OtherProviders } from "./OtherProviders";
import { ProviderAccountForm } from "./ProviderAccountForm";
import { ProviderInUsePanel } from "./ProviderInUsePanel";
import { SeriesForm } from "./SeriesForm";

const COPY = { ...EINVOICE_COPY, pageTitle: L.pageTitle };

/**
 * Cấu hình kết nối nhà cung cấp hoá đơn điện tử (docs 21 §2, BR-07, BR-09, BR-10): nhà cung cấp đang dùng (nói một lần), ký
 * hiệu theo năm, tài khoản, rồi các nhà cung cấp khác. Sandbox không có tài khoản, SePay đọc tài khoản từ biến môi trường của
 * máy chủ, nên hai NCC này không có form (BE `storeAccount` từ chối; Q-22 "§2 tài khoản NCC", BO-04). Kế toán chỉ xem; Quản trị
 * hệ thống sửa.
 */
export function EInvoiceSettingsView() {
  const canRead = useCan(EINVOICE_SETTINGS_PERMISSIONS.read);
  const canUpdate = useCan(EINVOICE_SETTINGS_PERMISSIONS.update);
  const settings = useEInvoiceSettings(canRead);
  const providers = useEInvoiceProviders(canRead);

  if (!canRead) return <LoadErrorState error={null} kind="no-read" copy={COPY} />;
  if (settings.isError)
    return (
      <LoadErrorState error={settings.error} copy={COPY} onRetry={() => void settings.refetch()} />
    );
  if (settings.isPending) return <PageSkeleton variant="detail" />;
  const s = settings.data;
  const all = providers.data ?? [];
  const inUse = all.find((p) => p.provider === s.provider);
  const name = EINVOICE_PROVIDER_LABELS[s.provider] ?? s.provider;

  return (
    <div className="surface-soft surface-compact space-y-4">
      <h1 className="sr-only">{COPY.pageTitle}</h1>
      <ProviderInUsePanel settings={s} inUse={inUse} canUpdate={canUpdate} />
      {canUpdate && (
        <DetailPanel title={L.seriesTitle}>
          <SeriesForm provider={s.provider} />
        </DetailPanel>
      )}
      {canUpdate && inUse && accountSource(inUse) === "stored" && (
        <DetailPanel title={L.accountOf(name)}>
          <ProviderAccountForm provider={inUse} />
        </DetailPanel>
      )}
      <OtherProviders
        providers={all.filter((p) => p.provider !== s.provider)}
        canUpdate={canUpdate}
      />
    </div>
  );
}
