"use client";

import { FilePlus2, FileText } from "lucide-react";

import {
  ADMIN_ROUTES,
  CUSTOMER_STATUS_BY_API,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { allowedCustomerActions, canChangeCustomerStatus } from "@/features/customer/lifecycle";
import { EmailText } from "@/components/shared/EmailText";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { CustomerStatusAction, isDangerCustomerAction } from "./CustomerStatusAction";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Customer } from "@/features/customer/types";

/**
 * Đầu trang chi tiết khách (backoffice-erp-ui B10): tên công ty lớn, mã khách mono, trạng thái, email; bên phải MỘT nút
 * chính — "Xin giá" (khách đang hoạt động), không thì bước mở khoá / mở lại, không nữa thì "Báo giá của khách" — mọi
 * việc khác trong menu "⋯" (tạm khoá /
 * đóng chữ đỏ). "Chỉnh sửa" ở đầu khung hồ sơ. UI-only — Backend phải re-check.
 */
export function CustomerObjectHeader({
  customer,
  can,
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
}) {
  // "Xin giá" starts a pricing request for this customer (HOP-DONG-API 18/12 §2.4, §6.8).
  const canQuote = customer.status === "ACTIVE" && can(PRICING_REQUEST_PERMISSIONS.create);
  const statusActions = allowedCustomerActions(customer.status, canChangeCustomerStatus(can));
  // Nút chính: tạo báo giá; khách bị khoá / đã đóng thì bước đưa khách về hoạt động
  const primaryStatus = canQuote
    ? undefined
    : statusActions.find((action) => !isDangerCustomerAction(action));
  const menuStatus = statusActions.filter((action) => action !== primaryStatus);
  const canReadQuotes = can(QUOTE_PERMISSIONS.read);
  // Không có việc chính nào khác (vd khách chờ kích hoạt) → "Báo giá của khách" là nút chính
  const quotesPrimary = canReadQuotes && !canQuote && !primaryStatus;
  const quotesLink = canReadQuotes && !quotesPrimary;
  const quotesTrigger = (
    <ActionTrigger
      icon={FileText}
      label="Báo giá của khách"
      href={ADMIN_ROUTES.quotes.byCustomer(customer.customerId)}
    />
  );
  return (
    <ObjectHeader
      name={customer.fullName}
      status={
        <StatusDot domain="customer" status={CUSTOMER_STATUS_BY_API[customer.status]} size="sm" />
      }
      meta={<EmailText email={customer.email} />}
      actions={
        <ObjectActions
          split
          menuLabel="Thao tác khác với khách hàng"
          hasMenu={quotesLink || menuStatus.length > 0}
          primary={
            canQuote ? (
              <ActionTrigger
                icon={FilePlus2}
                label="Xin giá"
                href={ADMIN_ROUTES.pricingRequests.create({ customerId: customer.customerId })}
              />
            ) : primaryStatus ? (
              <CustomerStatusAction customer={customer} action={primaryStatus} />
            ) : quotesPrimary ? (
              quotesTrigger
            ) : undefined
          }
        >
          {quotesLink && quotesTrigger}
          {/* Việc thường trước, việc phá huỷ (chữ đỏ) cuối menu */}
          {[...menuStatus]
            .sort((a, b) => Number(isDangerCustomerAction(a)) - Number(isDangerCustomerAction(b)))
            .map((action) => (
              <CustomerStatusAction key={action} customer={customer} action={action} />
            ))}
        </ObjectActions>
      }
    />
  );
}
