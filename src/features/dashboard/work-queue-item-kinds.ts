/** Which document each counted list holds and how it is named, for the lists whose rows have a page of their own. */
import { z } from "zod";

import {
  ADMIN_ROUTES,
  CHAT_INTERNAL_REQUEST_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  DESIGN_SALES_REVIEW_PERMISSIONS,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import {
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { CREDIT_REQUEST_PERMISSIONS, CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { WORK_QUEUE_API as API } from "@/constants/dashboard";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import {
  PAYMENT_REFUND_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";

import { formatMoney } from "@/lib/format";

import { itemKind } from "./work-queue-item";

import type { PermissionCode } from "@/lib/auth";
import type { WorkItemKind, WorkItemReader } from "./work-queue-item";
import type { WorkQueueRow } from "./work-queue-row";

const id = z.string().min(1);
const name = z.string().nullish();

const QUOTE = itemKind(
  [QUOTE_PERMISSIONS.viewPage],
  z.object({ id, quoteNumber: z.string(), customerName: name }),
  (row) => [ADMIN_ROUTES.quotes.detail(row.id), row.quoteNumber, row.customerName],
);

/** A contract is read, sent and signed inside its order. */
const CONTRACT = itemKind(
  [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read],
  z.object({ orderId: id, contractNumber: name, orderNumber: name, customerName: name }),
  (row) => [
    ADMIN_ROUTES.orders.contract(row.orderId),
    row.contractNumber ?? row.orderNumber,
    row.customerName,
  ],
);

const orderShape = z.object({ orderId: id, orderNumber: z.string(), customerName: name });
const ORDER = itemKind([ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read], orderShape, (row) => [
  ADMIN_ROUTES.orders.detail(row.orderId),
  row.orderNumber,
  row.customerName,
]);
/** A draft order waits for its contract to be sent, so it opens on that part of the order. */
const DRAFT_ORDER = itemKind(ORDER.permissions, orderShape, (row) => [
  ADMIN_ROUTES.orders.contract(row.orderId),
  row.orderNumber,
  row.customerName,
]);

const pricingShape = z.object({
  id,
  requestNumber: z.string(),
  revisionNo: z.number().int(),
  customerName: name,
});
/** The same request opens on the page where the holder of its step works. */
const pricing = (permissions: readonly PermissionCode[], hrefOf: (id: string) => string) =>
  itemKind(permissions, pricingShape, (row) => [
    hrefOf(row.id),
    PRICING_REQUEST_LABELS.revision(row.requestNumber, row.revisionNo),
    row.customerName,
  ]);
const PRICING_REQUEST = pricing(
  [PRICING_REQUEST_PERMISSIONS.viewPage],
  ADMIN_ROUTES.pricingRequests.detail,
);
const PRICING_COSTS = pricing([PRICING_ROUTE_PERMISSIONS.read], ADMIN_ROUTES.pricingRequests.costs);
const PRICING_ROUTE = pricing(
  [PRICING_ROUTE_PERMISSIONS.viewPage],
  ADMIN_ROUTES.pricingRoutes.detail,
);

/** One kind per counted endpoint. */
const KINDS: Readonly<Record<string, WorkItemKind>> = {
  [API.quotes]: QUOTE,
  [API.salesContracts]: CONTRACT,
  [API.orders]: ORDER,
  [API.pricingRequests]: PRICING_REQUEST,
  [API.internalQuestions]: itemKind(
    [CHAT_INTERNAL_REQUEST_PERMISSIONS.viewPage],
    z.object({ id, customerName: name, customerCode: name }),
    // Named by the customer it is about: the question itself runs to several lines
    (row) => [ADMIN_ROUTES.chat.requests.detail(row.id), row.customerName ?? row.customerCode],
  ),
  [API.projectQuoteRequests]: itemKind(
    [DESIGN_QUOTE_REQUEST_PERMISSIONS.read],
    z.object({ id, customerId: id, projectName: z.string(), customerName: name }),
    (row) => [
      ADMIN_ROUTES.designProjectQuoteRequests.detail(row.id, row.customerId),
      row.projectName,
      row.customerName,
    ],
  ),
  [API.designSalesReviews]: itemKind(
    [DESIGN_SALES_REVIEW_PERMISSIONS.read],
    z.object({ id, projectName: z.string(), customerName: name }),
    (row) => [ADMIN_ROUTES.designSalesReviews.detail(row.id), row.projectName, row.customerName],
  ),
  [API.returns]: itemKind(
    [RMA_PERMISSIONS.viewPage],
    z.object({ id, rmaNumber: z.string(), customerName: name }),
    (row) => [RETURN_ROUTES.detail(row.id), row.rmaNumber, row.customerName],
  ),
  [API.installments]: itemKind(
    [PAYMENT_INSTALLMENT_PERMISSIONS.viewPage],
    z.object({ installmentId: id, orderNumber: z.string(), customerName: name }),
    (row) => [
      PAYMENT_ROUTES.installments.detail(row.installmentId),
      row.orderNumber,
      row.customerName,
    ],
  ),
  [API.bankTransactions]: itemKind(
    [BANK_TRANSACTION_PERMISSIONS.viewPage],
    z.object({ id, amount: z.number(), currency: z.string().default("VND"), customerName: name }),
    (row) => [
      BANK_TRANSACTION_ROUTES.detail(row.id),
      formatMoney(row.amount, row.currency),
      row.customerName,
    ],
  ),
  [API.creditRequests]: itemKind(
    [CREDIT_REQUEST_PERMISSIONS.viewPage],
    z.object({ id, customerName: z.string() }),
    (row) => [CREDIT_REQUEST_ROUTES.detail(row.id), row.customerName],
  ),
  [API.einvoices]: itemKind(
    [EINVOICE_PERMISSIONS.viewPage],
    z.object({ id, code: z.string(), orderNumber: name, buyerName: name }),
    (row) => [EINVOICE_ROUTES.detail(row.id), row.orderNumber ?? row.code, row.buyerName],
  ),
  [API.refunds]: itemKind(
    [PAYMENT_REFUND_PERMISSIONS.viewPage],
    z.object({ orderId: id, orderNumber: z.string() }),
    (row) => [PAYMENT_ROUTES.refunds.ofOrder(row.orderId), row.orderNumber],
  ),
};

function kindOf(row: WorkQueueRow): WorkItemKind | undefined {
  if (row.route === ADMIN_ROUTES.pricingRoutes.list) return PRICING_ROUTE;
  if (row.path === API.pricingRequests && row.params.step === "COSTING") return PRICING_COSTS;
  if (row.path === API.orders && row.params.status === "DRAFT") return DRAFT_ORDER;
  return KINDS[row.path];
}

/** The reader of a queue's single document, when the viewer may open that document's page. */
export function itemReaderOf(
  row: WorkQueueRow,
  can: (code: PermissionCode) => boolean,
): WorkItemReader | undefined {
  const found = kindOf(row);
  return found?.permissions.every(can) ? found.read : undefined;
}
