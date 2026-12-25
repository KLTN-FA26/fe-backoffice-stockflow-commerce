import type { Order } from "../../types";

const PAYMENT_COLUMN = "payment";
const TOTAL_COLUMN = "totalAmount";

/**
 * Whether a column of the orders list has anything to show. The BE sends the installments' figures only to whoever may
 * read installments (bo-17, PR #497), and no amount at all to a role that may not see money: a column of dashes says
 * nothing to either.
 */
export function orderColumnShown(
  orders: readonly Order[] | undefined,
  canReadInstallments: boolean,
): (key: string) => boolean {
  const paymentReported = orders?.some((order) => order.paidAmount !== undefined) ?? false;
  const totalReported = orders?.some((order) => order.totalAmount !== null) ?? false;
  return (key) =>
    key === PAYMENT_COLUMN
      ? canReadInstallments && paymentReported
      : key !== TOTAL_COLUMN || canReadInstallments || totalReported;
}
