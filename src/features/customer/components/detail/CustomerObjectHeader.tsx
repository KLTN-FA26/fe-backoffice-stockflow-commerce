"use client";

import { FilePlus2, Pencil } from "lucide-react";

import { ADMIN_ROUTES, CUSTOMER_STATUS_BY_API, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { formatPhone } from "@/lib/format";
import { formatDate } from "@/lib/format/date";
import { allowedCustomerActions, canChangeCustomerStatus } from "@/features/customer/lifecycle";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { CustomerStatusAction, isDangerCustomerAction } from "./CustomerStatusAction";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Customer } from "@/features/customer/types";

const L = CUSTOMER_DETAIL_LABELS.header;

/**
 * Đầu trang khách (backoffice-erp-ui B10): tên công ty lớn; dưới tên là trạng thái và cách liên hệ, một dòng, mỗi thứ một
 * lần. Bên phải MỘT nút chính: "Xin giá" (khách đang hoạt động), không thì bước đưa khách về hoạt động, không nữa thì
 * "Sửa". Mọi việc khác trong menu "▾", tạm khoá / đóng chữ đỏ ở cuối. UI-only — Backend phải re-check.
 */
export function CustomerObjectHeader({
  customer,
  can,
  onEdit,
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
  /** Có khi người dùng có quyền sửa (`customer-customers:UPDATE`). */
  onEdit?: () => void;
}) {
  // "Xin giá" starts a pricing request for this customer (HOP-DONG-API 18/12 §2.4, §6.8).
  const canQuote = customer.status === "ACTIVE" && can(PRICING_REQUEST_PERMISSIONS.create);
  const statusActions = allowedCustomerActions(customer.status, canChangeCustomerStatus(can));
  const primaryStatus = canQuote
    ? undefined
    : statusActions.find((action) => !isDangerCustomerAction(action));
  const menuStatus = statusActions
    .filter((action) => action !== primaryStatus)
    .sort((a, b) => Number(isDangerCustomerAction(a)) - Number(isDangerCustomerAction(b)));
  const editIsPrimary = !canQuote && !primaryStatus;
  const edit = onEdit && <ActionTrigger icon={Pencil} label={L.edit} onClick={onEdit} />;

  const primary = canQuote ? (
    <ActionTrigger
      icon={FilePlus2}
      label={L.askPrice}
      href={ADMIN_ROUTES.pricingRequests.create({ customerId: customer.customerId })}
    />
  ) : primaryStatus ? (
    <CustomerStatusAction customer={customer} action={primaryStatus} />
  ) : (
    edit
  );
  return (
    <ObjectHeader
      name={customer.fullName}
      status={
        <StatusDot domain="customer" status={CUSTOMER_STATUS_BY_API[customer.status]} size="sm" />
      }
      meta={
        <>
          <EmailText email={customer.email} />
          {customer.phone && <span className="tabular-nums">{formatPhone(customer.phone)}</span>}
          {customer.taxCode && (
            <span>
              {L.taxCode} <span className={FACT_CODE_CLASS}>{customer.taxCode}</span>
            </span>
          )}
          <span className="tabular-nums">{L.since(formatDate(customer.createdAt))}</span>
        </>
      }
      actions={
        <ObjectActions
          split
          menuLabel={L.more}
          hasMenu={(!!edit && !editIsPrimary) || menuStatus.length > 0}
          primary={primary}
        >
          {!editIsPrimary && edit}
          {menuStatus.map((action) => (
            <CustomerStatusAction key={action} customer={customer} action={action} />
          ))}
        </ObjectActions>
      }
    />
  );
}
