import { Fragment } from "react";
import Link from "next/link";

import {
  ADMIN_ROUTES,
  CUSTOMER_FALLBACK_LABEL,
  ORDER_DELIVERY_FAILURE_LABELS,
  UI_LABELS,
} from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import { shippingWarehouseOf } from "../flow-selectors";
import { canChangeShippingAddress } from "../shipping-address";

import { useOrderLifecycle } from "./useOrderLifecycle";

import { OrderShippingAddressAction } from "./OrderShippingAddressAction";

import type { PermissionCode } from "@/lib/auth";
import { formatPhone } from "@/lib/format";
import type { Order } from "../types";

interface OrderInfoCardProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
}

const EMPTY = "—";

/** Mốc thời gian vòng đời đơn (BE PR #133) — chỉ hiện mốc đã có. */
const MILESTONES = [
  ["packedAt", UI_LABELS.cartonCheck.checkedAt],
  ["shippedAt", "Bàn giao vận chuyển"],
  ["deliveredAt", "Đã giao"],
  ["completedAt", "Hoàn tất"],
  ["closedAt", "Đã đóng sổ"],
] as const satisfies readonly (readonly [keyof Order, string])[];

/**
 * Khung hồ sơ đơn (backoffice-erp-ui B11): vòng đời nằm ngang ở đầu khung, 8 thông số (khách, báo giá nguồn, ngày đặt,
 * người nhận, email, địa chỉ giao kèm nút đổi, kho xuất, release), cuối khung là các mốc thời gian đã có và lý do giao
 * thất bại. Mã đơn, trạng thái và thao tác nằm ở header.
 */
export function OrderInfoCard({ order, can }: OrderInfoCardProps) {
  const flow = useOrderLifecycle(order, can);
  const warehouse = shippingWarehouseOf(order);
  const recipientPhone = order.recipientPhone && formatPhone(order.recipientPhone);
  const milestones = MILESTONES.filter(([key]) => order[key]);
  const footer =
    milestones.length > 0 || order.deliveryFailureReason ? (
      <dl className="flex flex-wrap gap-x-6 gap-y-1.5">
        {milestones.map(([key, label]) => {
          const value = order[key];
          return value ? (
            <Fragment key={key}>
              <div className="flex items-baseline gap-1.5">
                <dt className={FACT_LABEL_CLASS}>{label}</dt>
                <dd className={FACT_VALUE_CLASS}>{formatDateTime(value)}</dd>
              </div>
            </Fragment>
          ) : null;
        })}
        {order.deliveryFailureReason && (
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL_CLASS}>Giao thất bại</dt>
            <dd className={FACT_VALUE_CLASS}>
              {order.deliveryFailureReason === "UNKNOWN"
                ? "Không rõ"
                : ORDER_DELIVERY_FAILURE_LABELS[order.deliveryFailureReason]}
            </dd>
          </div>
        )}
      </dl>
    ) : undefined;

  return (
    <ProfileFrame
      label="Hồ sơ đơn hàng"
      head={
        <LifecycleSteps
          label="Vòng đời đơn hàng"
          steps={flow.steps}
          current={flow.current}
          alerts={flow.alerts}
        />
      }
      footer={footer}
    >
      <ProfileFact label="Khách hàng">
        {/* L-4: tên và mã khách trên hai dòng — không còn "Khách hàng demo0399990001". */}
        <span className="block truncate">
          {order.customerId
            ? order.customerName || order.customerCode || CUSTOMER_FALLBACK_LABEL
            : EMPTY}
        </span>
        {order.customerName && order.customerCode && (
          <span className="text-ink-secondary block font-[family-name:var(--font-mono)] text-xs font-normal">
            {order.customerCode}
          </span>
        )}
      </ProfileFact>
      <ProfileFact label="Báo giá">
        {order.sourceQuoteId ? (
          // BO-UX-25: quay về báo giá nguồn để so giá đã chốt (R5-7).
          <Link
            href={ADMIN_ROUTES.quotes.detail(order.sourceQuoteId)}
            className="text-accent-text hover:underline"
          >
            <span className="font-[family-name:var(--font-mono)]">
              {order.sourceQuoteNumber ?? ""}
            </span>
          </Link>
        ) : (
          EMPTY
        )}
      </ProfileFact>
      <ProfileFact label="Ngày đặt">
        <span className="tabular-nums">{formatDate(order.placedAt)}</span>
      </ProfileFact>
      {/* bo-18: chữ dài tự xuống dòng trong ô (ProfileFact) — email và địa chỉ không tràn khỏi khung. */}
      <ProfileFact
        label="Người nhận"
        title={[order.recipientName, recipientPhone].filter(Boolean).join(" · ") || undefined}
      >
        {order.recipientName || EMPTY}
        {recipientPhone && (
          <>
            {" · "}
            <span className="whitespace-nowrap tabular-nums">{recipientPhone}</span>
          </>
        )}
      </ProfileFact>
      <ProfileFact label="Email" title={order.contactEmail ?? undefined}>
        {order.contactEmail ? <EmailText email={order.contactEmail} /> : EMPTY}
      </ProfileFact>
      <ProfileFact label="Địa chỉ giao">
        <span className="block">{order.shippingAddressText ?? EMPTY}</span>
        {/* Ẩn từ thùng đầu tiên dán nhãn (08 BR-04). UI-only — Backend phải re-check (BR-16, ORDER_ADDRESS_LOCKED) */}
        {canChangeShippingAddress(order, can) && (
          <span className="mt-0.5 block font-normal">
            <OrderShippingAddressAction order={order} />
          </span>
        )}
      </ProfileFact>
      <ProfileFact label="Kho xuất">
        {/* L1: kho Sale đã chọn (BE `shippingWarehouse*`); BE cũ chưa trả thì kho đã release (issue #286). Tên + mã BE kèm
            trên đơn — không tải cả danh mục kho, người thiếu quyền đọc kho vẫn thấy tên. */}
        {warehouse.id ? (
          <>
            <span className="block truncate">
              {warehouse.name ?? warehouse.code ?? (
                <span className="text-ink-secondary">Đã chọn kho xuất</span>
              )}
            </span>
            {warehouse.name && warehouse.code && (
              <span className="text-ink-secondary block font-[family-name:var(--font-mono)] text-xs font-normal">
                {warehouse.code}
              </span>
            )}
          </>
        ) : (
          "Chưa chọn kho xuất"
        )}
      </ProfileFact>
      <ProfileFact label="Xuất kho lúc">
        {order.releasedAt ? (
          <span className="tabular-nums">{formatDateTime(order.releasedAt)}</span>
        ) : (
          EMPTY
        )}
      </ProfileFact>
    </ProfileFrame>
  );
}
