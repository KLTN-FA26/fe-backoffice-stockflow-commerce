"use client";

import {
  ADMIN_ROUTES,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_STATUS_LABELS,
  SALES_CONTRACT_STATUS_LABELS,
} from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { formatMoney } from "@/lib/format/money";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { chatStatusWord } from "../../inbox-view";
import { chatErrorMessage } from "../../mutations";
import { useProjectDossier } from "../../project-api";
import { useDealThread } from "../deals/deal-thread";
import { splitDossier } from "../deals/dossier-extras";
import { RequestOutcome } from "./RequestOutcome";
import { RevisionLine } from "./RevisionLine";

/**
 * The project's dossier (BE `/chat/projects/{id}/dossier`): its design requests (state, approved designs, outcome, the
 * quote drawn), and the quotes (supplements, revisions) and orders (contract, amendments) no deal group above carries.
 * Chat by deal: below the per-deal groups in a project's conversation, same card style; each document shown once.
 */
export function ProjectDossier({
  projectId,
  customerId,
}: {
  projectId: string;
  customerId?: string;
}) {
  const query = useProjectDossier(projectId);
  const thread = useDealThread();
  if (query.isPending) return <Skeleton className="h-24 w-full" />;
  if (query.isError)
    return (
      <div role="alert">
        {chatErrorMessage(query.error)}{" "}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {L.retry}
        </Button>
      </div>
    );
  const data = query.data;
  // Each document once: a quote or order a deal group above carries is shown there (with its revision, supplements,
  // amendments); here only the requests and what no deal covers (all of it when there is no deal context)
  const { leftQuotes, leftOrders } = splitDossier(data, thread?.deals ?? []);
  return (
    <section aria-label={L.dossier} className="space-y-2.5">
      <h3 className="text-ink-primary text-sm font-semibold">
        {L.dossier} · {data.project.name}
      </h3>
      <div className="bg-bg-surface border-border-default space-y-2 rounded-(--card-radius) border px-3 py-2 text-[0.8125rem]">
        {data.requests.length + data.quotes.length + data.orders.length === 0 && <p>{L.empty}</p>}
        {data.requests.length > 0 && <h4 className="text-ink-tertiary text-xs">{L.requests}</h4>}
        <ul className="space-y-2 text-xs">
          {data.requests.map((r) => (
            <li key={r.id}>
              {customerId && (
                <PermittedLink
                  permission={DESIGN_QUOTE_REQUEST_PERMISSIONS.viewPage}
                  href={ADMIN_ROUTES.designProjectQuoteRequests.detail(r.id, customerId)}
                  className="text-accent-text hover:underline"
                >
                  {L.request}
                </PermittedLink>
              )}
              {/* The outcome below says how it ended: "Đã đóng" above it would only repeat that */}
              {!r.outcome && (
                <p>
                  {r.status in L.requestStates
                    ? L.requestStates[r.status as keyof typeof L.requestStates]
                    : L.unknownStatus}
                </p>
              )}
              <p>
                {[r.deliveryAddressLabel, `${r.approvedCount}/${r.lineCount}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <RequestOutcome value={r} />
              {r.quoteId && r.quoteNumber && (
                <p>
                  {L.quotedAs}:{" "}
                  <PermittedLink
                    permission={QUOTE_PERMISSIONS.viewPage}
                    href={ADMIN_ROUTES.quotes.detail(r.quoteId)}
                    className="text-accent-text hover:underline"
                  >
                    {r.quoteNumber}
                  </PermittedLink>
                </p>
              )}
            </li>
          ))}
        </ul>
        {leftQuotes.length > 0 && <h4 className="text-ink-tertiary text-xs">{L.quotes}</h4>}
        <ul className="space-y-2 text-xs">
          {leftQuotes.map(({ quote }) => (
            <li key={quote.id}>
              <PermittedLink
                permission={QUOTE_PERMISSIONS.viewPage}
                href={ADMIN_ROUTES.quotes.detail(quote.id)}
                className="text-accent-text hover:underline"
              >
                {quote.number}
              </PermittedLink>
              <p>{statusLabel(QUOTE_STATUS_LABELS, quote.status)}</p>
              {quote.kind === "SUPPLEMENT" && quote.baseNumber && (
                <p>{L.supplement(quote.baseNumber)}</p>
              )}
              <RevisionLine quote={quote} />
            </li>
          ))}
        </ul>
        {leftOrders.length > 0 && <h4 className="text-ink-tertiary text-xs">{L.orders}</h4>}
        <ul className="space-y-2 text-xs">
          {leftOrders.map((o) => (
            <li key={o.id}>
              <PermittedLink
                permission={ORDER_PERMISSIONS.viewPage}
                href={ADMIN_ROUTES.orders.detail(o.id)}
                className="text-accent-text hover:underline"
              >
                {o.number}
              </PermittedLink>
              <p>
                {chatStatusWord(o.status) ?? L.unknownStatus} · {formatMoney(o.total, o.currency)}
              </p>
              {o.contract && (
                <PermittedLink
                  permission={ORDER_PERMISSIONS.viewPage}
                  href={ADMIN_ROUTES.orders.contract(o.id)}
                  className="text-accent-text hover:underline"
                >
                  {o.contract.contract.number} ·{" "}
                  {statusLabel(SALES_CONTRACT_STATUS_LABELS, o.contract.contract.status)}
                </PermittedLink>
              )}
              {o.amendments.map((a) => (
                <p key={a.supplementNumber}>{L.amended(a.supplementNumber)}</p>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function statusLabel(labels: Readonly<Record<string, string>>, status: string) {
  return labels[status] ?? L.unknownStatus;
}
