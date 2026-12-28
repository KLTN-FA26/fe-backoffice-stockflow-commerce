"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_SKU_PAGE_LABELS as L, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import type { LoadErrorKind } from "@/lib/api/load-error";

const { common, loadError } = UI_LABELS;

const COPY: Record<LoadErrorKind, { title: string; description?: string }> = {
  "not-found": { title: L.detail.notFound, description: L.detail.notFoundDescription },
  forbidden: { title: loadError.forbiddenTitle },
  "no-read": { title: loadError.noReadTitle },
  "invalid-data": {
    title: loadError.invalidDataTitle,
    description: loadError.invalidDataDescription,
  },
  network: { title: loadError.networkTitle, description: loadError.networkDescription },
  server: { title: loadError.serverTitle, description: loadError.serverDescription },
  permissions: {
    title: loadError.permissionsTitle,
    description: loadError.permissionsDescription,
  },
};

/** Trang tải lỗi (api-conventions §8): chỉ 404 / id sai định dạng mới là "không tìm thấy". */
export function CustomerSkuError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const kind = classifyLoadError(error);
  const copy = COPY[kind];
  const canRetry = kind !== "not-found" && kind !== "forbidden";
  const traceId = error instanceof ApiError ? error.traceId : undefined;
  return (
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{L.navLabel}</h1>
      <EmptyState
        title={copy.title}
        description={copy.description}
        action={
          <div className="flex items-center gap-2">
            {canRetry && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {common.retry}
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link href={ADMIN_ROUTES.customerSkus.list}>{common.backToList}</Link>
            </Button>
          </div>
        }
      />
      {canRetry && traceId && (
        <p className="text-ink-tertiary mt-2 text-center text-xs">
          {common.traceId}: <span className="font-[family-name:var(--font-mono)]">{traceId}</span>
        </p>
      )}
    </div>
  );
}
