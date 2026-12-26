"use client";

import { cn } from "cn";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_STATUS_LABELS,
  SALES_CONTRACT_STATUS_LABELS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import {
  EINVOICE_PERMISSIONS,
  EINVOICE_ROUTES,
  EINVOICE_STATUS_BY_API,
} from "@/constants/einvoice";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-projects";
import { CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";

import { formatCompact, formatMoney } from "@/lib/format/money";
import { statusLabelVi } from "@/lib/status-map";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { chatStatusWord } from "../../inbox-view";
import { useProjectDossier } from "../../project-api";
import { dealName, dealStage, paidPercent } from "../../selectors-deal";
import { ChatStatusPill } from "../ChatStatusPill";
import { RevisionLine } from "../projects/RevisionLine";
import { useDealThread } from "./deal-thread";
import { splitDossier } from "./dossier-extras";

import type { ReactNode } from "react";
import type { ChatDeal } from "../../schemas";
import type { DealExtras } from "./dossier-extras";

const LINK = "text-accent-text font-[family-name:var(--font-mono)] text-xs hover:underline";
const MUTED = "text-ink-tertiary";

const word = (labels: Readonly<Record<string, string>>, status: string) =>
  labels[status] ?? chatStatusWord(status) ?? status;

function invoiceStatus(status: string): string {
  const display = (EINVOICE_STATUS_BY_API as Readonly<Record<string, string>>)[status];
  return display ? (statusLabelVi(display, "invoice") ?? display) : status;
}

/** "C26TAA-0000123" once issued, else the invoice's own code (as the e-invoice list reads it). */
function invoiceNumber(invoice: ChatDeal["invoices"][number]): string {
  if (invoice.invoiceNumber == null || !invoice.symbol) return invoice.code ?? invoice.id;
  return `${invoice.symbol}-${String(invoice.invoiceNumber).padStart(7, "0")}`;
}

/** Short facts side by side; in the narrow panel one that does not fit takes its own line. */
function Facts({ items }: { items: readonly (string | null | undefined)[] }) {
  return (
    <span className="flex flex-wrap gap-x-2">
      {items.filter(Boolean).map((item) => (
        <span key={item}>{item}</span>
      ))}
    </span>
  );
}

function Row({
  label,
  children,
  meta,
  sub,
}: {
  label: string;
  children: ReactNode;
  meta?: ReactNode;
  /** Second lines from the project dossier (revision, supplement base, amendments). */
  sub?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-2 py-1">
      <span className="text-ink-tertiary text-xs">{label}</span>
      <div className="min-w-0">
        {/* A number is read whole: when the state beside it is too long, the state takes its own line. */}
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
          <span className="min-w-0 truncate">{children}</span>
          {meta && <span className="text-ink-tertiary min-w-0 text-xs tabular-nums">{meta}</span>}
        </div>
        {sub && <div className="text-ink-secondary text-xs">{sub}</div>}
      </div>
    </li>
  );
}

/**
 * The dossier grouped by deal (owner decision 2026-12-05; contract §6): per deal, its quote, order, contract,
 * installments paid of total with a bar, shipping, invoices and the request cards, each linking to its page (shown only
 * with the permission to open it, AUTH-8). The block's head filters the thread to the deal (again: back to "Tất cả").
 * Each document once: in a project's conversation the project dossier's quote revision, supplements and amendments are
 * shown inside their deal (`splitDossier`); the project section below keeps the requests and what no deal covers.
 */
export function DealDossier({ projectId }: { projectId?: string }) {
  const thread = useDealThread();
  const dossier = useProjectDossier(projectId ?? "");
  if (!thread || thread.deals.length === 0) return null;
  const { extrasOf } = splitDossier(projectId ? dossier.data : undefined, thread.deals);
  return (
    <section aria-label={L.dossier} className="space-y-2.5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-ink-primary text-sm font-semibold">{L.dossier}</h3>
        <span className="text-ink-tertiary text-xs">{L.dealCount(thread.deals.length)}</span>
      </div>
      {thread.deals.map((deal) => (
        <DealBlock
          key={deal.key}
          deal={deal}
          extras={extrasOf(deal)}
          on={thread.filter === deal.key}
          onToggle={() => thread.setFilter(thread.filter === deal.key ? null : deal.key)}
          onJump={thread.jumpTo}
        />
      ))}
    </section>
  );
}

function DealBlock({
  deal,
  extras,
  on,
  onToggle,
  onJump,
}: {
  deal: ChatDeal;
  extras: DealExtras;
  on: boolean;
  onToggle: () => void;
  onJump: (seq: number) => void;
}) {
  const stage = dealStage(deal);
  const name = dealName(deal);
  return (
    <div
      className={cn(
        "bg-bg-surface overflow-hidden rounded-(--card-radius) border text-[0.8125rem]",
        on ? "border-brand ring-brand/30 ring-1" : "border-border-default",
      )}
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={L.filterOn(name)}
        onClick={onToggle}
        className="border-border-default bg-bg-subtle hover:bg-bg-muted flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b px-3 py-1.5 text-left"
      >
        {/* Both numbers of the deal in full: the state goes under them when the two do not fit on one line */}
        <span className="text-ink-primary min-w-0 font-[family-name:var(--font-mono)] text-[0.6875rem] font-medium">
          {name}
        </span>
        {stage && <ChatStatusPill toneKey={stage.toneKey} label={stage.label} />}
      </button>
      <ul className="divide-border-default/60 divide-y px-3 py-1">
        {deal.requests.length > 0 && (
          <Row label={L.rows.request}>
            <span className="flex flex-wrap gap-x-2">
              {deal.requests.map((request, index) => (
                <button
                  key={request.messageId}
                  type="button"
                  onClick={() => onJump(request.seq)}
                  className="text-accent-text text-xs hover:underline"
                >
                  {deal.requests.length > 1 ? L.showCardN(index + 1) : L.showCard}
                </button>
              ))}
            </span>
          </Row>
        )}
        {deal.quote && (
          <Row
            label={L.rows.quote}
            meta={word(QUOTE_STATUS_LABELS, deal.quote.status)}
            sub={extras.quote && <RevisionLine quote={extras.quote} />}
          >
            <PermittedLink
              permission={QUOTE_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.quotes.detail(deal.quote.id)}
              className={LINK}
              plainClassName="font-[family-name:var(--font-mono)] text-xs"
            >
              {deal.quote.number}
            </PermittedLink>
          </Row>
        )}
        {extras.supplements.map((supplement) => (
          <Row
            key={supplement.id}
            label={L.rows.supplement}
            meta={word(QUOTE_STATUS_LABELS, supplement.status)}
            sub={
              <>
                {supplement.baseNumber && <p>{P.supplement(supplement.baseNumber)}</p>}
                <RevisionLine quote={supplement} />
              </>
            }
          >
            <PermittedLink
              permission={QUOTE_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.quotes.detail(supplement.id)}
              className={LINK}
              plainClassName="font-[family-name:var(--font-mono)] text-xs"
            >
              {supplement.number}
            </PermittedLink>
          </Row>
        ))}
        {deal.order ? (
          <Row
            label={L.rows.order}
            meta={
              <Facts
                items={[
                  chatStatusWord(deal.order.status),
                  formatMoney(deal.order.total, deal.order.currency),
                ]}
              />
            }
            sub={!deal.contract && <Amendments order={extras.order} />}
          >
            <PermittedLink
              permission={ORDER_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.orders.detail(deal.order.id)}
              className={LINK}
              plainClassName="font-[family-name:var(--font-mono)] text-xs"
            >
              {deal.order.number}
            </PermittedLink>
          </Row>
        ) : (
          <li className={cn(MUTED, "py-1 text-xs")}>{L.noOrder}</li>
        )}
        {deal.contract && deal.order && (
          <Row
            label={L.rows.contract}
            meta={word(SALES_CONTRACT_STATUS_LABELS, deal.contract.status)}
            sub={<Amendments order={extras.order} />}
          >
            <PermittedLink
              permission={ORDER_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.orders.contract(deal.order.id)}
              className={LINK}
              plainClassName="font-[family-name:var(--font-mono)] text-xs"
            >
              {deal.contract.number}
            </PermittedLink>
          </Row>
        )}
        {deal.installments && <Payment installments={deal.installments} />}
        {deal.shipping && <Shipping shipping={deal.shipping} />}
        {deal.invoices.map((invoice) => (
          <Row key={invoice.id} label={L.rows.invoice} meta={invoiceStatus(invoice.status)}>
            <PermittedLink
              permission={EINVOICE_PERMISSIONS.viewPage}
              href={EINVOICE_ROUTES.detail(invoice.id)}
              className={LINK}
              plainClassName="font-[family-name:var(--font-mono)] text-xs"
            >
              {invoiceNumber(invoice)}
            </PermittedLink>
          </Row>
        ))}
      </ul>
    </div>
  );
}

function Amendments({ order }: { order: DealExtras["order"] }) {
  if (!order || order.amendments.length === 0) return null;
  return order.amendments.map((a) => (
    <p key={a.supplementNumber}>{P.amended(a.supplementNumber)}</p>
  ));
}

function Payment({ installments }: { installments: NonNullable<ChatDeal["installments"]> }) {
  const percent = paidPercent(installments);
  return (
    <li className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-2 py-1">
      <span className="text-ink-tertiary text-xs">{L.rows.payment}</span>
      <span className="min-w-0">
        <span className="flex items-baseline justify-between gap-2">
          <span className="tabular-nums">
            {L.installments(installments.paid, installments.total)}
          </span>
          <span className="text-ink-tertiary text-xs tabular-nums">
            {L.paidOf(
              formatCompact(installments.paidAmount),
              formatCompact(installments.totalAmount),
            )}
          </span>
        </span>
        <span
          role="progressbar"
          aria-label={L.rows.payment}
          aria-valuemin={0}
          aria-valuemax={installments.total}
          aria-valuenow={installments.paid}
          className="bg-bg-muted mt-1 block h-1 overflow-hidden rounded-full"
        >
          <span className="bg-positive block h-full" style={{ width: `${percent}%` }} />
        </span>
      </span>
    </li>
  );
}

function Shipping({ shipping }: { shipping: NonNullable<ChatDeal["shipping"]> }) {
  const latest = shipping.shipments[shipping.shipments.length - 1];
  if (!latest)
    return (
      <Row
        label={L.rows.shipping}
        meta={shipping.deliveryBatches > 0 ? L.batches(shipping.deliveryBatches) : undefined}
      >
        <span className={MUTED}>{L.notShipped}</span>
      </Row>
    );
  const status = chatStatusWord(latest.status) ?? latest.status;
  const batch =
    latest.deliveryBatchSeq != null && shipping.deliveryBatches > 0
      ? L.batch(latest.deliveryBatchSeq, shipping.deliveryBatches)
      : null;
  return (
    <Row label={L.rows.shipping} meta={<Facts items={[batch, status]} />}>
      <PermittedLink
        permission={SHIPMENT_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.shipments.detail(latest.id)}
        className={LINK}
        plainClassName="font-[family-name:var(--font-mono)] text-xs"
      >
        {latest.code}
      </PermittedLink>
    </Row>
  );
}
