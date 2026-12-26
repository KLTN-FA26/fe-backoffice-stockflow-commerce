import { CREDIT_PROFILE_PERMISSIONS } from "@/constants";

import { CreditProfileCard } from "./CreditProfileCard";
import { PaymentScheduleCard } from "./PaymentScheduleCard";

import type { CustomerParts, CustomerSlots } from "@/features/customer/detail-tabs";
import type { PermissionCode } from "@/lib/auth/me-permissions";

/**
 * The customer's money: what is due and unpaid, the credit they are given, what the company owes them back (P8), and the
 * schedule their new contracts start from. The sums stand at the top of the page.
 */
export function CustomerMoneyTab({
  customerId,
  customerName,
  can,
  parts,
  slots,
}: {
  customerId: string;
  customerName: string;
  can: (permission: PermissionCode) => boolean;
  parts: CustomerParts;
  slots: CustomerSlots;
}) {
  return (
    <div className="space-y-5">
      {parts.installments && slots.installments?.(customerId)}
      {parts.creditProfile && (
        <CreditProfileCard
          customerId={customerId}
          canRead={can(CREDIT_PROFILE_PERMISSIONS.read)}
          canApprove={can(CREDIT_PROFILE_PERMISSIONS.approve)}
        />
      )}
      {parts.credits && slots.credits?.(customerId)}
      {parts.paymentSchedule && (
        <PaymentScheduleCard customerId={customerId} customerName={customerName} />
      )}
    </div>
  );
}
