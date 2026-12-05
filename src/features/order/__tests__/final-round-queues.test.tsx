import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { contractDraft, contractOrderDto } from "../__fixtures__/contract";
import { mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { ContractCreditDecision } from "../components/contract-credit-review/ContractCreditDecision";
import { ReleasableBatchList } from "../components/releasable-batches/ReleasableBatchList";
import { contractCreditReviewDtoSchema } from "../contract-credit-review-schemas";

afterEach(() => vi.restoreAllMocks());

const row = contractCreditReviewDtoSchema.parse({
  reviewId: "r",
  orderId: contractOrderDto.orderId,
  orderNumber: contractOrderDto.orderNumber,
  contractId: "c",
  contractNumber: "HD-1",
  contractVersion: 3,
  customerId: "customer",
  checkOutcome: "OVER_LIMIT",
  submittedAt: "2026-12-04T00:00:00Z",
});

describe("credit and release queues final round", () => {
  it("open supplement disables approval with the reason and a quote link", async () => {
    mockOrderApiGet([], {});
    renderOrderScreen(
      <ContractCreditDecision
        canDecide
        row={{
          ...row,
          openSupplement: { quoteId: "q", quoteNumber: "QT-BS1", visibleToCustomer: false },
        }}
      />,
    );
    expect(screen.getByText(F.creditSupplement("QT-BS1"))).toBeVisible();
    expect(screen.getByRole("link", { name: "Xem QT-BS1" })).toHaveAttribute(
      "href",
      "/admin/quotes/q",
    );
    await userEvent.click(screen.getByRole("button", { name: /Thao tác/ }));
    expect(screen.getByRole("button", { name: /^Duyệt/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Từ chối" })).toBeEnabled();
  });

  it("contract mergeAskPending also disables credit approval", async () => {
    mockOrderApiGet([SALES_CONTRACT_PERMISSIONS.read, ORDER_PERMISSIONS.read], {
      [`/orders/${row.orderId}/contract`]: () => ({ ...contractDraft, mergeAskPending: true }),
      [`/orders/${row.orderId}`]: () => ({
        ...contractOrderDto,
        sourceQuoteId: "base",
        sourceQuoteNumber: "QT-1",
      }),
    });
    renderOrderScreen(<ContractCreditDecision canDecide row={row} />);
    expect(await screen.findByText(F.mergePending("QT-1"))).toBeVisible();
    expect(screen.getByRole("link", { name: F.mergeAsks })).toHaveAttribute(
      "href",
      "/admin/quotes/base#merge-asks",
    );
    await userEvent.click(screen.getByRole("button", { name: /Thao tác/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Duyệt/ })).toBeDisabled());
  });

  it("warehouse list labels both redelivery release kinds", async () => {
    mockOrderApiGet([ORDER_PERMISSIONS.release], {
      "/orders/releasable-batches": () => ({
        total: 2,
        truncated: false,
        items: [
          { orderId: "o1", orderNumber: "SO-1", kind: "REDELIVERY" },
          { orderId: "o2", orderNumber: "SO-2", kind: "REDELIVERY_WITH_NEXT_BATCH", batchSeq: 2 },
        ],
      }),
    });
    renderOrderScreen(<ReleasableBatchList />);
    expect(await screen.findByText(F.redelivery)).toBeVisible();
    expect(screen.getByText(`${F.redeliveryWithBatch} · Đợt 2`)).toBeVisible();
  });

  it("warehouse list opens on Tất cả: asks for status=ALL, shows released batches with their state", async () => {
    const spy = mockOrderApiGet([ORDER_PERMISSIONS.release], {
      "/orders/releasable-batches": () => ({
        total: 2,
        truncated: false,
        items: [
          { orderId: "o1", orderNumber: "SO-1", kind: "BATCH", batchSeq: 1, state: "RELEASED" },
          { orderId: "o2", orderNumber: "SO-2", kind: "BATCH", batchSeq: 2, state: "RELEASABLE" },
        ],
      }),
    });
    renderOrderScreen(<ReleasableBatchList />);
    expect(await screen.findByText("SO-1")).toBeVisible();
    const params = (
      spy.mock.calls.find((c) => c[0] === "/orders/releasable-batches")?.[1] as {
        params: Record<string, unknown>;
      }
    ).params;
    expect(params).toMatchObject({ status: "ALL", limit: 100 });
    expect(screen.getByText("Đã xuất kho")).toBeVisible();
    expect(screen.getAllByText("Chờ xuất").length).toBeGreaterThan(0);
  });

  it("warehouse list: ?status=RELEASABLE asks for the releasable batches only", async () => {
    const spy = mockOrderApiGet([ORDER_PERMISSIONS.release], {
      "/orders/releasable-batches": () => ({ total: 0, truncated: false, items: [] }),
    });
    renderOrderScreen(<ReleasableBatchList />, "?status=RELEASABLE");
    expect(await screen.findByText("Chưa có đợt giao nào đủ hàng chờ xuất kho.")).toBeVisible();
    const params = (
      spy.mock.calls.find((c) => c[0] === "/orders/releasable-batches")?.[1] as {
        params: Record<string, unknown>;
      }
    ).params;
    expect(params).toMatchObject({ status: "RELEASABLE" });
  });
});
