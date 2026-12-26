import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { renderWithProviders } from "@/test/render";

import { OrderPaymentEntry } from "./OrderPaymentEntry";

const { replace, address, me } = vi.hoisted(() => ({
  replace: vi.fn(),
  address: { query: "" },
  me: { state: { isPending: false, isSuccess: true, data: undefined as unknown } },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(address.query),
}));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useMyPermissions: () => me.state,
}));
vi.mock("@/features/payment", () => ({
  OrderInstallmentsView: ({ orderId }: { orderId: string }) => <p>thin page of {orderId}</p>,
}));

const signedIn = (permissions: readonly string[]) => {
  me.state = {
    isPending: false,
    isSuccess: true,
    data: { roles: [], permissions, dataScope: "ALL" },
  };
};
const ORDER_READER = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  PAYMENT_INSTALLMENT_PERMISSIONS.read,
];

afterEach(() => {
  replace.mockReset();
  address.query = "";
});

describe("OrderPaymentEntry — the old address of an order's installments", () => {
  it("whoever may open the order goes to the payment part of it, the trip they came from included", async () => {
    signedIn(ORDER_READER);
    address.query = "loadId=load-1&loadCode=CX-0001";
    renderWithProviders(<OrderPaymentEntry orderId="ord-1" />);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/admin/orders/ord-1?loadId=load-1&loadCode=CX-0001#payment",
      ),
    );
    expect(screen.queryByText(/thin page/)).not.toBeInTheDocument();
  });

  it.each(ORDER_READER)("without %s: the page of its own, as before", (missing) => {
    signedIn(ORDER_READER.filter((code) => code !== missing));
    renderWithProviders(<OrderPaymentEntry orderId="ord-1" />);
    expect(screen.getByText("thin page of ord-1")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("permissions still loading: neither page yet", () => {
    me.state = { isPending: true, isSuccess: false, data: undefined };
    renderWithProviders(<OrderPaymentEntry orderId="ord-1" />);
    expect(screen.queryByText(/thin page/)).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("permissions that could not be read: the thin page, which says so itself", () => {
    me.state = { isPending: false, isSuccess: false, data: undefined };
    renderWithProviders(<OrderPaymentEntry orderId="ord-1" />);
    expect(screen.getByText("thin page of ord-1")).toBeInTheDocument();
  });
});
