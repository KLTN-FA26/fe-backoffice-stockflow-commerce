"use client";

import { AlertTriangle, Ban, Search, XCircle } from "lucide-react";

import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import {
  ADMIN_ROUTES,
  CUSTOMER_LEGAL_PROFILE_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
} from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import {
  rejectionText,
  salesTodoWarnings,
  transactionWatchText,
  warningMessages,
  withdrawalBlockedText,
} from "../selectors";

import { TaxClassAction } from "./TaxClassAction";

import type { EInvoice } from "../types";

const TODO = EINVOICE_LABELS.salesTodo;
const D = EINVOICE_LABELS.detail;

/**
 * Điều người không xử lý hoá đơn (Sale) phải bổ sung (HOP-DONG-API-1 §E8): chỉ hồ sơ pháp lý / e-mail của khách, kèm
 * liên kết tới hồ sơ — mở thẳng hộp sửa khi có quyền sửa, quay lại hoá đơn này sau khi lưu. UI-only, BE kiểm lại.
 */
function SalesTodo({ invoice }: { invoice: EInvoice }) {
  const canEditLegal = useCan(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.update);
  const todo = salesTodoWarnings(invoice);
  if (todo.length === 0) return null;
  const href = canEditLegal
    ? ADMIN_ROUTES.customers.legalProfile(invoice.customerId, EINVOICE_ROUTES.detail(invoice.id))
    : ADMIN_ROUTES.customers.detail(invoice.customerId);
  return (
    <div
      role="alert"
      className="border-warning/30 bg-warning/5 space-y-2 rounded-[var(--r-sm)] border p-3 text-[0.8125rem]"
    >
      <p className="text-ink-primary font-semibold">{TODO.title}</p>
      <ul className="space-y-1">
        {todo.map((code) => (
          <li key={code} className="text-ink-primary flex gap-2">
            <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
            {TODO[code]}
          </li>
        ))}
      </ul>
      <PermittedLink
        permission={CUSTOMER_PERMISSIONS.viewPage}
        href={href}
        className="text-accent-text font-medium hover:underline"
      >
        {TODO.openProfile}
      </PermittedLink>
    </div>
  );
}

/** Hoá đơn đang ở nhà cung cấp: chờ kết quả, và vì sao người được rút chưa rút được (audit r2 H-2, thay cho nút). */
function AtProvider({ invoice }: { invoice: EInvoice }) {
  const canWithdraw = useCan(EINVOICE_PERMISSIONS.approve);
  if (invoice.status !== "SUBMITTING") return null;
  const waiting = !invoice.warnings.includes("UNKNOWN_TO_PROVIDER") && D.waiting;
  const blocked = canWithdraw && withdrawalBlockedText(invoice);
  if (!waiting && !blocked) return null;
  return (
    <p role="status" className="text-ink-secondary text-[0.8125rem]">
      {[waiting, blocked].filter(Boolean).join(" ")}
    </p>
  );
}

/**
 * Các dải thông báo của hoá đơn, đứng giữa đầu trang và khung hồ sơ: đang chờ nhà cung cấp, cảnh báo của BE, việc Sale phải bổ
 * sung, lý do bị từ chối hoặc huỷ nháp, giao dịch đang tra lại. Không có gì để nói thì không vẽ gì.
 */
export function EInvoiceNotices({ invoice }: { invoice: EInvoice }) {
  // Người xử lý hoá đơn (Kế toán) và người theo dõi mọi khách (Sales Manager) thấy mọi cảnh báo; Sale chỉ thấy phần mình
  // bổ sung được trên hồ sơ khách (§E8). UI-only — chỉ là cách trình bày, BE quyết định ai đọc được hoá đơn.
  const canUpdate = useCan(EINVOICE_PERMISSIONS.update);
  const readsEveryCustomer = useCan(EINVOICE_SCOPE_PERMISSIONS.allCustomers);
  const seesAllWarnings = canUpdate || readsEveryCustomer;
  const warnings = seesAllWarnings ? warningMessages(invoice) : [];
  const watch = transactionWatchText(invoice);
  return (
    <div className="mb-5 space-y-3 empty:hidden">
      <AtProvider invoice={invoice} />
      {warnings.length > 0 && (
        <ul
          role="alert"
          className="border-warning/30 bg-warning/5 space-y-1 rounded-[var(--r-sm)] border p-3 text-[0.8125rem]"
        >
          {warnings.map((line) => (
            <li key={line} className="text-ink-primary flex gap-2">
              <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
              {line}
            </li>
          ))}
        </ul>
      )}
      {!seesAllWarnings && <SalesTodo invoice={invoice} />}
      {/* Demo D-8: cảnh báo bảo gán nhóm thuế → cho gán ngay ở đây (quyền product-tax-class:UPDATE) */}
      <TaxClassAction invoice={invoice} />
      {invoice.status === "REJECTED" && (
        <p className="text-danger flex gap-2 text-[0.8125rem]">
          <XCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {rejectionText(invoice)} Sửa nguyên nhân, mở lại thành nháp rồi phát hành lại.
        </p>
      )}
      {/* Audit r3 EINV-3: tra lại giao dịch đã buông — hiện cả khi hoá đơn đã mở lại / gửi lại (BE vẫn tra giao dịch cũ) */}
      {watch && (
        <p
          role={watch.tone === "warning" ? "alert" : undefined}
          className={`flex gap-2 text-[0.8125rem] ${watch.tone === "warning" ? "text-ink-primary" : "text-ink-secondary"}`}
        >
          {watch.tone === "warning" ? (
            <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
          ) : (
            <Search aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          )}
          {watch.text}
        </p>
      )}
      {invoice.status === "VOIDED_DRAFT" && (
        <p className="text-ink-secondary flex gap-2 text-[0.8125rem]">
          <Ban aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          Đã huỷ nháp{invoice.voidedAt ? ` lúc ${formatDateTime(invoice.voidedAt)}` : ""}:{" "}
          {invoice.voidReason ?? "—"}
        </p>
      )}
    </div>
  );
}
