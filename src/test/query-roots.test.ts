import { describe, expect, it } from "vitest";

import { bankLedgerKeys } from "@/features/bank-ledger/queries";
import { chatKeys } from "@/features/chat/queries";
import { costSheetKeys } from "@/features/cost-sheet/queries";
import { designKeys } from "@/features/design-review/queries";
import { customerKeys } from "@/features/customer/queries";
import { projectQuoteRequestKeys } from "@/features/design-quote-request/queries";
import { myOrderKeys } from "@/features/customer-order/queries";
import { fulfillmentKeys } from "@/features/fulfillment/queries";
import { stockKeys, stockReservationKeys } from "@/features/inventory/queries";
import { marginPolicyKeys } from "@/features/margin-policy/queries";
import { orderKeys } from "@/features/order/queries";
import { installmentKeys, refundKeys } from "@/features/payment/queries";
import { plateSetKeys } from "@/features/plate-set/queries";
import { linePriceCheckKeys } from "@/features/quote/components/form/useLinePriceCheck";
import { quoteKeys } from "@/features/quote/queries";

import { QUERY_ROOTS } from "@/lib/api/query-roots";

describe("QUERY_ROOTS match the owning features' key factories (cross-feature invalidation)", () => {
  it.each([
    ["customers", customerKeys.all],
    ["quotes", quoteKeys.all],
    ["chat", chatKeys.all],
    ["orders", orderKeys.all],
    ["projectQuoteRequests", projectQuoteRequestKeys.all],
    ["myOrders", myOrderKeys.all],
    ["fulfillmentTasks", fulfillmentKeys.all],
    ["inventoryStock", stockKeys.all],
    ["inventoryReservations", stockReservationKeys.all],
    ["paymentRefunds", refundKeys.all],
    ["paymentInstallments", installmentKeys.all],
    ["bankLedger", bankLedgerKeys.all],
    ["costSheets", costSheetKeys.all],
    ["marginPolicy", marginPolicyKeys.all],
    ["plateSets", plateSetKeys.all],
    ["designs", designKeys.all],
  ] as const)("%s", (root, keys) => {
    expect(QUERY_ROOTS[root]).toEqual(keys);
  });
});

describe("the draft price check sits under the quotes root", () => {
  it("is refreshed by every write that invalidates the quotes (cost sheet, override, margin policy)", () => {
    expect(linePriceCheckKeys.draft("sig").slice(0, 1)).toEqual(QUERY_ROOTS.quotes);
  });
});
