"use client";

import {
  CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_HISTORY_PERMISSIONS,
  VARIANT_PERMISSIONS,
} from "@/constants";
import {
  CUSTOMER_HISTORY_LABELS,
  CUSTOMER_HISTORY_MAX_SKUS,
} from "@/constants/labels-customer-history";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useCustomerSkus } from "@/lib/references/customer-skus";
import { HeaderMultiOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";

import { useCustomerHistory } from "../queries";
import { neverSold, skuOptions } from "../selectors";
import { CustomerHistorySummary } from "./CustomerHistorySummary";
import { HistoryError, HistorySkeleton } from "./HistoryStates";
import { LastSoldTable } from "./LastSoldTable";
import { SalesWithCostSection } from "./SalesWithCostSection";
import { useHistorySkuFilter } from "./useHistorySkuFilter";

import type { ReactNode } from "react";

const L = CUSTOMER_HISTORY_LABELS;
const NO_SKUS: readonly string[] = [];

/**
 * The customer history card (B3.2; THIET-KE k.5; BR-Q27): the BE's figures, then one table - the price each SKU was last
 * sold at or, for holders of the margins right, each sale with its cost and margin. The one filter the BE takes is the SKUs asked
 * (header filter on the SKU columns, in the URL). Hidden without `sales-customer-history:READ` (UI-only: Backend phải
 * re-check — 403, and 409 CUSTOMER_OWNED_BY_OTHER_SALES for another salesperson's customer). Exported for pages that
 * compose it (customer detail tab; price review; the cost sheet, prices only).
 */
export function CustomerHistoryCard({
  customerId,
  skus = NO_SKUS,
  titled = false,
  pricesOnly = false,
}: {
  customerId: string;
  /**
   * The SKUs of the place the card sits in (a quote's lines, a cost sheet's SKU): asked while the SKU filter is empty,
   * instead of the BE's default of the 50 sold most recently.
   */
  skus?: readonly string[];
  /** Beside another object (price review) its first panel carries the card's name; on the customer tab, the tab does. */
  titled?: boolean;
  /**
   * The table without the customer's figures: a cost sheet is about one SKU's price, and what the customer bought and owes
   * is on the customer's own page, a click on the name away.
   */
  pricesOnly?: boolean;
}) {
  const can = usePermissionChecker();
  if (!can(CUSTOMER_HISTORY_PERMISSIONS.read)) return null;
  return (
    <CustomerHistoryContent
      customerId={customerId}
      placeSkus={skus}
      canReadMargins={can(CUSTOMER_HISTORY_PERMISSIONS.marginsRead)}
      canReadSkus={can(VARIANT_PERMISSIONS.read)}
      // The customer's own page says what is overdue under the name, to whoever may read the credit profile.
      showOverdue={titled || !can(CREDIT_PROFILE_PERMISSIONS.read)}
      titled={titled}
      pricesOnly={pricesOnly}
    />
  );
}

function CustomerHistoryContent({
  customerId,
  placeSkus,
  canReadMargins,
  canReadSkus,
  showOverdue,
  titled,
  pricesOnly,
}: {
  customerId: string;
  placeSkus: readonly string[];
  canReadMargins: boolean;
  canReadSkus: boolean;
  showOverdue: boolean;
  titled: boolean;
  pricesOnly: boolean;
}) {
  const filter = useHistorySkuFilter();
  const asked =
    filter.skus.length > 0
      ? filter.skus
      : skuOptions(placeSkus).slice(0, CUSTOMER_HISTORY_MAX_SKUS);
  const query = useCustomerHistory(customerId, asked);
  // Options of the SKU filter: the unfiltered card (cached from the first load) and, when readable, the customer's own
  // SKUs - so a SKU never sold, or older than the 50 shown, can be asked too.
  const unfiltered = useCustomerHistory(customerId, []);
  const ownSkus = useCustomerSkus(customerId, canReadSkus);
  const options = skuOptions(
    (ownSkus.data ?? []).map((s) => s.sku),
    (unfiltered.data?.skus ?? []).map((s) => s.sku),
    filter.skus,
  ).map((value) => ({ value, label: value }));

  /** One line in place of the figures; beside another object it still needs the card's name. */
  const line = (content: ReactNode) => {
    if (pricesOnly) return <DetailPanel title={L.lastSold.title}>{content}</DetailPanel>;
    return titled ? <DetailPanel title={L.card}>{content}</DetailPanel> : content;
  };
  if (query.isPending) return line(<HistorySkeleton />);
  if (query.isError)
    return line(<HistoryError error={query.error} retry={() => void query.refetch()} />);
  const history = query.data;
  // Never sold: one line, as the orders tables say "nothing yet" - not a tall dashed box.
  if (filter.skus.length === 0 && neverSold(history))
    return line(<p className="text-ink-tertiary text-[0.8125rem]">{L.empty}</p>);

  const skuFilter = (
    <HeaderMultiOptionFilter
      label={L.filter.sku}
      values={filter.skus}
      options={options}
      onToggle={filter.toggle}
      onClear={filter.clear}
      searchPlaceholder={L.filter.search}
      emptyLabel={L.filter.none}
    />
  );
  return (
    <section aria-label={L.tab} className="space-y-5" aria-busy={query.isFetching}>
      {!pricesOnly && (
        <CustomerHistorySummary
          title={titled ? L.card : L.summary.title}
          history={history}
          showOverdue={showOverdue}
        />
      )}
      {canReadMargins ? (
        <SalesWithCostSection
          customerId={customerId}
          skus={asked}
          lastSold={history.skus}
          lastSoldSettled={!query.isPlaceholderData}
          skuFilter={skuFilter}
        />
      ) : (
        <DetailSection title={L.lastSold.title} bare>
          <LastSoldTable rows={history.skus} skuFilter={skuFilter} />
        </DetailSection>
      )}
    </section>
  );
}
