"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { hasPermission, useMyPermissions } from "@/lib/auth";
import { OrderInstallmentsView } from "@/features/payment";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** What the payment part of the order's own page needs: open the page, read the order, read its installments. */
const ON_THE_ORDER_PAGE = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  PAYMENT_INSTALLMENT_PERMISSIONS.read,
] as const;

/**
 * `/admin/payment/installments/orders/{orderId}`: the order's page shows the same installments beside its contract and its
 * invoices, so whoever may open the order is taken to that part of it, with the trip they came from (`?loadId=&loadCode=`,
 * S07-5) kept. Anyone else gets the installments on a page of their own, as before. UI-only: both pages check the
 * permissions again, and so does the BE.
 */
export function OrderPaymentEntry({ orderId }: { orderId: string }) {
  const router = useRouter();
  const query = useSearchParams().toString();
  const permissions = useMyPermissions();
  const forward =
    permissions.isSuccess &&
    ON_THE_ORDER_PAGE.every((code) => hasPermission(permissions.data, code));

  useEffect(() => {
    if (forward) router.replace(ADMIN_ROUTES.orders.payment(orderId, query));
  }, [forward, orderId, query, router]);

  // Permissions that could not be read: the thin page says so itself.
  if (permissions.isPending || forward) return <PageSkeleton variant="detail" />;
  return <OrderInstallmentsView orderId={orderId} />;
}
