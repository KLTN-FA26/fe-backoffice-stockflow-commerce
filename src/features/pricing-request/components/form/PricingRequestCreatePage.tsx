"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormField } from "@/components/shared/FormField";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";

import { pricingErrorMessage } from "../../errors";
import { useCreatePricingRequest } from "../../mutations";
import { usePricingRequestPrefill } from "../../queries";
import { bodyFromForm, formFromDraft, requestLabel } from "../../selectors";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestForm } from "./PricingRequestForm";

import type { PricingRequestCreateSource } from "@/constants/routes";

const SOURCE_KEYS = [
  "quoteRequestId",
  "fromQuoteId",
  "fromOrderId",
  "customerId",
  "amendsOrderId",
] as const;

function CreateContent() {
  const router = useRouter();
  const params = useSearchParams();
  const source: PricingRequestCreateSource = Object.fromEntries(
    SOURCE_KEYS.flatMap((key) => (params.get(key) ? [[key, params.get(key)]] : [])),
  );
  const skus = params.getAll("skus");
  const [customerId, setCustomerId] = useState(source.customerId ?? "");
  const hasSource = SOURCE_KEYS.some((key) => key !== "customerId" && source[key]);
  const query = usePricingRequestPrefill(
    { ...source, customerId: customerId || undefined, ...(skus.length > 0 ? { skus } : {}) },
    hasSource || !!customerId,
  );
  const create = useCreatePricingRequest();
  const [requestId] = useState(() => crypto.randomUUID());
  const back = { href: ADMIN_ROUTES.pricingRequests.list };
  if (query.isError)
    return <LoadErrorState error={query.error} copy={PRICING_REQUEST_COPY} back={back} />;
  if (!hasSource && !customerId)
    return (
      <div className="surface-soft surface-compact">
        <DetailPanel title={F.createTitle}>
          <FormField id="pricing-customer" label={F.customer} required className="max-w-md">
            <CustomerPicker idPrefix="pricing-customer" value="" onChange={setCustomerId} />
          </FormField>
        </DetailPanel>
      </div>
    );
  const draft = query.data;
  if (!draft) return <PageSkeleton variant="detail" />;
  const notes = [
    draft.customerNote ? `${F.customerNote}: ${draft.customerNote}` : null,
    ...draft.warnings.map((code) => F.warnings[code] ?? code),
  ].filter((note): note is string => !!note);
  return (
    <div className="surface-soft surface-compact">
      <PricingRequestForm
        key={draft.customerId}
        initial={formFromDraft(draft)}
        title={F.createTitle}
        submitLabel={F.submit}
        pending={create.isPending}
        error={create.isError ? pricingErrorMessage(create.error) : null}
        wish={draft.batchCount > 1 ? `${F.customerWish}: ${F.wishBatches(draft.batchCount)}` : null}
        notes={notes}
        customerLocked={hasSource}
        onSubmit={(values) =>
          create.mutate(
            {
              ...bodyFromForm(values),
              requestId,
              source: draft.source,
              customerId: values.customerId,
              sourceQuoteRequestId: draft.sourceQuoteRequestId ?? null,
              requotedFromQuoteId: draft.requotedFromQuoteId ?? null,
              requotedFromOrderId: draft.requotedFromOrderId ?? null,
              amendsOrderId: draft.amendsOrderId ?? null,
            },
            {
              onSuccess: (request) => {
                toast.success(L.toasts.created(requestLabel(request)));
                router.push(ADMIN_ROUTES.pricingRequests.detail(request.id));
              },
            },
          )
        }
      />
    </div>
  );
}

/** "Chốt yêu cầu" / "Tạo yêu cầu xin giá": nguồn từ URL (`quoteRequestId`, `fromQuoteId`, `fromOrderId`, `customerId`). */
export function PricingRequestCreatePage() {
  const canCreate = useCan(PRICING_REQUEST_PERMISSIONS.create);
  return (
    <PermissionBoundary permissions={[PRICING_REQUEST_PERMISSIONS.viewPage]}>
      {canCreate ? (
        <CreateContent />
      ) : (
        <LoadErrorState
          error={null}
          kind="no-read"
          copy={PRICING_REQUEST_COPY}
          back={{ href: ADMIN_ROUTES.pricingRequests.list }}
        />
      )}
    </PermissionBoundary>
  );
}
