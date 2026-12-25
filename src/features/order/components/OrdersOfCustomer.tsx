"use client";

import { ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { useCan } from "@/lib/auth";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";

import { useOrders } from "../queries";
import { buildOrderColumns } from "./order-list/columns";
import { DEFAULT_COLUMNS } from "./order-list/constants";
import { orderColumnShown } from "./order-list/shown-columns";

/**
 * The orders of one customer (`GET /orders?customerId=`, UI/UX bo-30) on the customer's page: the columns the orders list
 * opens with, so an order says there what it says here - what is paid, what is overdue, what comes next.
 */
export function OrdersOfCustomer({ customerId }: { customerId: string }) {
  const canRead = useCan(ORDER_PERMISSIONS.read);
  const canReadInstallments = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const paging = useRelatedPaging("ordersPage");
  const query = useOrders(
    { customerId, page: paging.page, size: paging.size },
    { enabled: canRead },
  );
  if (!canRead) return null;
  const shown = orderColumnShown(query.data?.items, canReadInstallments);
  return (
    <RelatedDocumentsTable
      query={query}
      columns={buildOrderColumns().filter(({ key }) => DEFAULT_COLUMNS.includes(key) && shown(key))}
      rowKey={(row) => row.orderId}
      copy={CUSTOMER_RELATED_LABELS.orders}
      icon={<ShoppingCart className="size-8" />}
      listHref={ADMIN_ROUTES.orders.ofCustomer(customerId)}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
