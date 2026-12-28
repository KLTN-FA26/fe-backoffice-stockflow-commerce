"use client";

import { ADMIN_ROUTES, CUSTOMER_SKU_PAGE_LABELS, PRODUCT_PERMISSIONS } from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber, formatRatePercent } from "@/lib/format/number";
import { statusLabelVi } from "@/lib/status-map";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import {
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";

import { customerSkuSteps } from "../../lifecycle";

import type { ReactNode } from "react";
import type { CustomerSkuItem } from "../../types";

const L = CUSTOMER_SKU_PAGE_LABELS.detail;
const LINK = "text-accent-text hover:underline";

/** Khung hồ sơ của SKU khách: vòng đời ở đầu khung, dưới là lưới thông số (backoffice-erp-ui B11). */
export function CustomerSkuProfile({ item }: { item: CustomerSkuItem }) {
  const { steps, current } = customerSkuSteps(item.status);
  const facts: [label: string, value: ReactNode][] = [
    [
      L.customer,
      <CustomerName
        key="customer"
        id={item.ownerCustomerId}
        name={item.ownerCustomerName}
        code={item.ownerCustomerCode}
      />,
    ],
  ];
  if (item.productName)
    facts.push([
      L.product,
      <PermittedLink
        key="product"
        permission={PRODUCT_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.products.detail(item.productId)}
        className={LINK}
      >
        {item.productName}
      </PermittedLink>,
    ]);
  if (item.sourceVariantId && item.sourceSku)
    facts.push([
      L.source,
      <PermittedLink
        key="source"
        permission={PRODUCT_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.variant(item.sourceVariantId)}
        className={LINK}
      >
        {item.sourceSku}
      </PermittedLink>,
    ]);
  facts.push(
    // Docs 01 BR-03: SKU riêng đóng theo thùng của quy cách gốc, không có thùng của chính nó
    [
      L.unitsPerCarton,
      item.unitsPerCarton == null ? L.noCarton : formatNumber(item.unitsPerCarton),
    ],
    [L.createdAt, formatDate(item.createdAt)],
    // Thuế suất BE tính cho hôm nay theo nhóm thuế của sản phẩm (docs 14 BR-21)
    [L.tax, item.taxRate == null ? L.noTax : formatRatePercent(item.taxRate)],
  );
  if (item.obsoletedAt) facts.push([L.obsoletedAt, formatDateTime(item.obsoletedAt)]);
  const spans = rowFillSpans(facts.length);
  return (
    <ProfileFrame
      label={L.profile}
      head={
        <LifecycleSteps
          label={L.lifecycle}
          steps={steps.map((step) => statusLabelVi(step, "sku") ?? step)}
          current={current}
          endTone={item.status === "OBSOLETE" ? "muted" : undefined}
        />
      }
    >
      {facts.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
    </ProfileFrame>
  );
}
