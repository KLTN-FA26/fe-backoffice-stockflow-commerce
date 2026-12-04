/**
 * L2 + L3: dải "Việc tiếp theo" trên đầu trang đơn — Quản lý kho thấy "Xuất kho đợt 1" khoá khi đợt mới giữ 0/20 thùng,
 * bật khi giữ đủ 20/20; Sale thấy nút "Chọn kho xuất"; Điều phối có lối "Lập đơn sản xuất".
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";
import { renderWithProviders } from "@/test/render";

import { apiOrder } from "../__fixtures__/order";
import { toOrder } from "../api";

import { OrderNextStepStrip } from "./OrderNextStepStrip";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDto } from "../types";

const confirmed = (releaseReadiness: OrderDto["releaseReadiness"]) =>
  toOrder({ ...apiOrder, status: "CONFIRMED", releaseReadiness } as OrderDto);

const as = (codes: readonly PermissionCode[]) => (code: PermissionCode) => codes.includes(code);

const batch = { kind: "BATCH", deliveryBatchId: "b-1", batchSeq: 1, neededCartons: 20 } as const;

describe("OrderNextStepStrip", () => {
  it("đơn nháp chờ hợp đồng tải xong mới hiện bước tiếp theo", () => {
    const order = toOrder({ ...apiOrder, status: "DRAFT" });
    const { rerender } = renderWithProviders(
      <OrderNextStepStrip order={order} can={as([])} canRelease={false} contractLoading />,
    );
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
    rerender(
      <OrderNextStepStrip
        order={order}
        can={as([])}
        canRelease={false}
        contractLoading={false}
        contract={{ status: "DRAFT", creditReview: "NONE" }}
      />,
    );
    expect(screen.getByRole("region", { name: "Việc tiếp theo" })).toHaveTextContent(
      "Hoàn thiện và gửi hợp đồng cho khách",
    );
  });
  it("Quản lý kho, đợt 1 mới giữ 0/20 thùng → 'Xuất kho đợt 1' khoá, nói chưa tới bước của kho", () => {
    const order = confirmed({
      ...batch,
      releasable: false,
      reason: "ORDER_STOCK_NOT_HELD",
      heldCartons: 0,
    });
    renderWithProviders(
      <OrderNextStepStrip order={order} can={as([ORDER_PERMISSIONS.release])} canRelease />,
    );
    expect(screen.getByRole("region", { name: "Việc tiếp theo" })).toHaveTextContent(
      "Chưa tới bước của kho — Đợt 1 mới giữ 0/20 thùng.",
    );
    const button = screen.getByRole("button", { name: "Xuất kho đợt 1" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Đợt 1 mới giữ 0/20 thùng.");
  });

  it("Quản lý kho, đợt 1 giữ đủ 20/20 thùng → 'Xuất kho đợt 1' bật", () => {
    const order = confirmed({ ...batch, releasable: true, reason: null, heldCartons: 20 });
    renderWithProviders(
      <OrderNextStepStrip order={order} can={as([ORDER_PERMISSIONS.release])} canRelease />,
    );
    expect(screen.getByRole("button", { name: "Xuất kho đợt 1" })).toBeEnabled();
    expect(screen.getByText(/Đợt 1 đủ hàng \(20 thùng\) — xuất kho\./)).toBeInTheDocument();
  });

  it("Sale, đơn chưa có kho xuất → nút 'Chọn kho xuất' ngay trên đầu trang", () => {
    const order = confirmed({
      ...batch,
      releasable: false,
      reason: "NO_SHIPPING_WAREHOUSE",
      heldCartons: 0,
    });
    renderWithProviders(
      <OrderNextStepStrip
        order={order}
        can={as([ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update])}
        canRelease={false}
      />,
    );
    expect(screen.getByRole("button", { name: "Chọn kho xuất" })).toBeEnabled();
  });

  it("Điều phối, đợt thiếu hàng → link 'Lập đơn sản xuất' mở hộp Lập của đợt", () => {
    const order = confirmed({
      ...batch,
      releasable: false,
      reason: "ORDER_STOCK_NOT_HELD",
      heldCartons: 5,
    });
    renderWithProviders(
      <OrderNextStepStrip
        order={order}
        can={as([PRODUCTION_ORDER_PERMISSIONS.create])}
        canRelease={false}
      />,
    );
    expect(screen.getByRole("link", { name: "Lập đơn sản xuất" })).toHaveAttribute(
      "href",
      `/admin/production-orders?tab=batches&drawOrder=${apiOrder.orderId}&drawBatch=1`,
    );
  });

  it("đơn đã xuất kho → không có dải", () => {
    const order = toOrder({ ...apiOrder, status: "READY_TO_FULFILL" } as OrderDto);
    renderWithProviders(
      <OrderNextStepStrip order={order} can={as([ORDER_PERMISSIONS.release])} canRelease={false} />,
    );
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
  });
});
